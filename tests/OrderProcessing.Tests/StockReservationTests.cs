using System.Text.Json;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Shared.Contracts;
using Shared.Messaging;
using StockService.Data;
using StockService.Stock;

namespace OrderProcessing.Tests;

public class StockReservationTests(PostgresFixture postgres) : IClassFixture<PostgresFixture>
{
    // Seeded in StockDbContext: 5 monitors.
    private const string Monitor = "monitor";

    // A real hub with no browsers connected.
    private static readonly IHubContext<StockHub> Hub = new ServiceCollection()
        .AddLogging().AddSignalR().Services.BuildServiceProvider().GetRequiredService<IHubContext<StockHub>>();

    [Fact]
    public async Task Reserves_stock_when_there_is_enough()
    {
        var options = await CreateDatabaseAsync();

        await HandleAsync(options, "m1", new OrderPlaced(Guid.NewGuid(), Monitor, 2));

        Assert.Equal(3, await AvailableAsync(options));
        Assert.True(Assert.Single(await ResultsAsync(options)).Reserved);
    }

    [Theory]
    [InlineData(Monitor, 6, "Not enough stock")]
    [InlineData("no-such-product", 1, "Unknown product")]
    public async Task Rejects_an_order_it_cannot_fill(string productId, int quantity, string reason)
    {
        var options = await CreateDatabaseAsync();

        await HandleAsync(options, "m1", new OrderPlaced(Guid.NewGuid(), productId, quantity));

        Assert.Equal(5, await AvailableAsync(options));
        var result = Assert.Single(await ResultsAsync(options));
        Assert.False(result.Reserved);
        Assert.Equal(reason, result.Reason);
    }

    [Fact]
    public async Task The_same_message_twice_reserves_stock_once()
    {
        var options = await CreateDatabaseAsync();
        var message = new OrderPlaced(Guid.NewGuid(), Monitor, 2);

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
            HandleAsync(options, $"m{i}", new OrderPlaced(Guid.NewGuid(), Monitor, 1))));

        Assert.Equal(0, await AvailableAsync(options));
        var results = await ResultsAsync(options);
        Assert.Equal(5, results.Count(r => r.Reserved));
        Assert.Equal(5, results.Count(r => !r.Reserved));
    }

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
        await new OrderPlacedHandler(db, Hub, NullLogger<OrderPlacedHandler>.Instance)
            .HandleAsync(messageId, message, CancellationToken.None);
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
