using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Shared.Contracts;
using Shared.Messaging;
using StockService.Data;
using StockService.Stock;

namespace OrderProcessing.Tests;

public class StockReservationTests(PostgresFixture postgres) : IClassFixture<PostgresFixture>
{
    // Seeded in StockDbContext: 5 monitors.
    private const string Monitor = "monitor";

    private static readonly StockNotifier Notifier = new(new NoLiveUpdates<StockChanged>());

    [Fact]
    public async Task Reserves_stock_when_there_is_enough()
    {
        var options = await CreateDatabaseAsync();

        await HandleAsync(options, "m1", Order((Monitor, 2)));

        Assert.Equal(3, await AvailableAsync(options));
        var result = Assert.Single(await ResultsAsync(options));
        Assert.True(result.Reserved);
        Assert.Equal(new ReservedItem(Monitor, "27-inch monitor", 18999, 2), Assert.Single(result.Items));
    }

    [Theory]
    [InlineData(Monitor, 6, "Not enough stock: 27-inch monitor")]
    [InlineData("no-such-product", 1, "Unknown product")]
    public async Task Rejects_an_order_it_cannot_fill(string productId, int quantity, string reason)
    {
        var options = await CreateDatabaseAsync();

        await HandleAsync(options, "m1", Order((productId, quantity)));

        Assert.Equal(5, await AvailableAsync(options));
        var result = Assert.Single(await ResultsAsync(options));
        Assert.False(result.Reserved);
        Assert.Equal(reason, result.Reason);
    }

    [Fact]
    public async Task Reserves_nothing_when_one_item_is_sold_out()
    {
        var options = await CreateDatabaseAsync();

        // "monitor" is reserved first, because items are handled in alphabetical order.
        await HandleAsync(options, "m1", Order((Monitor, 2), ("mug", 1000)));

        Assert.Equal(5, await AvailableAsync(options));
        Assert.Equal("Not enough stock: Ceramic mug", Assert.Single(await ResultsAsync(options)).Reason);
    }

    [Fact]
    public async Task A_cancelled_order_returns_its_stock_once()
    {
        var options = await CreateDatabaseAsync();
        var order = Order((Monitor, 2));
        await HandleAsync(options, "m1", order);

        for (var i = 0; i < 2; i++)
        {
            await using var db = new StockDbContext(options);
            await new MessageProcessor<OrderCancelled>(db, new OrderCancelledHandler(db, Notifier))
                .ProcessAsync("m2", new OrderCancelled(order.OrderId, order.Items), attempt: 1, CancellationToken.None);
        }

        Assert.Equal(5, await AvailableAsync(options));
    }

    [Fact]
    public async Task A_failed_attempt_changes_nothing_and_giving_up_rejects_the_order()
    {
        var options = await CreateDatabaseAsync();
        var order = Order((Monitor, 2)) with { FailAttempts = 5 };

        await Assert.ThrowsAsync<InvalidOperationException>(() => HandleAsync(options, "m1", order));
        Assert.Empty(await ResultsAsync(options));

        await using (var db = new StockDbContext(options))
        {
            await new MessageProcessor<OrderPlaced>(db, new OrderPlacedHandler(db, Notifier))
                .GiveUpAsync(order, CancellationToken.None);
        }

        Assert.Equal(5, await AvailableAsync(options));
        Assert.False(Assert.Single(await ResultsAsync(options)).Reserved);
    }

    [Fact]
    public async Task The_same_message_twice_reserves_stock_once()
    {
        var options = await CreateDatabaseAsync();
        var message = Order((Monitor, 2));

        await HandleAsync(options, "m1", message);
        await HandleAsync(options, "m1", message);

        Assert.Equal(3, await AvailableAsync(options));
        Assert.Single(await ResultsAsync(options));
    }

    [Fact]
    public async Task Orders_arriving_together_never_oversell()
    {
        var options = await CreateDatabaseAsync();

        // 10 orders for 1 monitor each, handled in parallel, with only 5 in stock.
        await Task.WhenAll(Enumerable.Range(1, 10).Select(i =>
            HandleAsync(options, $"m{i}", Order((Monitor, 1)))));

        Assert.Equal(0, await AvailableAsync(options));
        var results = await ResultsAsync(options);
        Assert.Equal(5, results.Count(r => r.Reserved));
        Assert.Equal(5, results.Count(r => !r.Reserved));
    }

    [Theory]
    [InlineData(5, 4, 1)] // 1 of 5 left: filled up
    [InlineData(5, 3, 0)] // 2 of 5 left: still enough
    public async Task Products_that_run_low_are_filled_up_again(int fullStock, int ordered, int refilled)
    {
        var options = await CreateDatabaseAsync();
        await HandleAsync(options, "m1", Order((Monitor, ordered)));

        await using var db = new StockDbContext(options);
        Assert.Equal(refilled, await StockRefill.RefillAsync(db, CancellationToken.None));
        Assert.Equal(refilled == 1 ? fullStock : fullStock - ordered, await AvailableAsync(options));
    }

    private static OrderPlaced Order(params (string ProductId, int Quantity)[] items) =>
        new(Guid.NewGuid(), items.Select(i => new OrderedItem(i.ProductId, i.Quantity)).ToList());

    private async Task<DbContextOptions<StockDbContext>> CreateDatabaseAsync()
    {
        var options = PostgresFixture.Options<StockDbContext>(postgres.NewDatabase());
        await using var db = new StockDbContext(options);
        await db.Database.MigrateAsync();
        return options;
    }

    private static async Task HandleAsync(
        DbContextOptions<StockDbContext> options, string messageId, OrderPlaced message)
    {
        await using var db = new StockDbContext(options);
        await new MessageProcessor<OrderPlaced>(db, new OrderPlacedHandler(db, Notifier))
            .ProcessAsync(messageId, message, attempt: 1, CancellationToken.None);
    }

    private static async Task<int> AvailableAsync(DbContextOptions<StockDbContext> options)
    {
        await using var db = new StockDbContext(options);
        return (await db.Products.SingleAsync(p => p.Id == Monitor)).Available;
    }

    private static async Task<List<StockResult>> ResultsAsync(DbContextOptions<StockDbContext> options)
    {
        await using var db = new StockDbContext(options);
        var bodies = await db.Set<OutboxMessage>().Select(m => m.Body).ToListAsync();
        return bodies.Select(b => JsonSerializer.Deserialize<StockResult>(b)!).ToList();
    }
}
