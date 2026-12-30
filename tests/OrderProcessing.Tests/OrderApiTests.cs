using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using OrderApi.Data;
using OrderApi.Orders;
using Shared.Contracts;
using Shared.Messaging;

namespace OrderProcessing.Tests;

public class OrderApiTests(PostgresFixture postgres) : IClassFixture<PostgresFixture>
{
    [Fact]
    public async Task Creating_an_order_saves_it_with_its_message()
    {
        await using var app = new OrderApiFactory(postgres);
        var browser = await app.SignInAsync();

        // The same product twice becomes one line.
        var response = await browser.PostAsJsonAsync("/api/orders", new CreateOrderRequest(
            "Asha", "Jaipur", [new("mouse", 1), new("mug", 2), new("mouse", 2)]));

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        var order = (await response.Content.ReadFromJsonAsync<OrderResponse>())!;
        Assert.Equal("Pending", order.Status);

        var outbox = await app.UseDatabaseAsync(db => db.Set<OutboxMessage>().SingleAsync());
        Assert.Equal(QueueNames.OrderPlaced, outbox.Queue);
        Assert.Null(outbox.SentAt);
        var message = JsonSerializer.Deserialize<OrderPlaced>(outbox.Body)!;
        Assert.Equal(order.Id, message.OrderId);
        Assert.Equal([new OrderedItem("mouse", 3), new OrderedItem("mug", 2)], message.Items);
    }

    [Theory]
    [InlineData("", "Jaipur", "mug", 1)]
    [InlineData("Asha", "", "mug", 1)]
    [InlineData("Asha", "Jaipur", "", 1)]
    [InlineData("Asha", "Jaipur", "mug", 0)]
    [InlineData("Asha", "Jaipur", "mug", 21)]
    public async Task Invalid_orders_are_refused(string name, string city, string productId, int quantity)
    {
        await using var app = new OrderApiFactory(postgres);
        var browser = await app.SignInAsync();

        var response = await browser.PostAsJsonAsync("/api/orders",
            new CreateOrderRequest(name, city, [new CreateOrderItem(productId, quantity)]));
        var emptyCart = await browser.PostAsJsonAsync("/api/orders", new CreateOrderRequest("Asha", "Jaipur", []));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, emptyCart.StatusCode);
        Assert.Empty((await browser.GetFromJsonAsync<List<OrderResponse>>("/api/orders"))!);
    }

    [Fact]
    public async Task A_buyer_cannot_see_or_change_another_buyers_order()
    {
        await using var app = new OrderApiFactory(postgres);
        var order = await app.PlaceReservedOrderAsync(await app.SignInAsync());
        var other = await app.SignInAsync();

        Assert.Empty((await other.GetFromJsonAsync<List<OrderResponse>>("/api/orders"))!);
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/api/orders/{order.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/api/orders/{order.Id}/trace")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await PayAsync(other, order, approve: true)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await CancelAsync(other, order)).StatusCode);
    }

    [Fact]
    public async Task Reserved_stock_sets_the_price_and_asks_for_payment()
    {
        await using var app = new OrderApiFactory(postgres);
        var order = await app.PlaceReservedOrderAsync(await app.SignInAsync());

        Assert.Equal("AwaitingPayment", order.Status);
        Assert.Equal(998, order.Total);
        Assert.Equal("Ceramic mug", Assert.Single(order.Lines).ProductName);
    }

    [Fact]
    public async Task A_message_id_that_was_already_handled_is_ignored()
    {
        await using var app = new OrderApiFactory(postgres);
        var browser = await app.SignInAsync();
        var order = await OrderApiFactory.PlaceOrderAsync(browser);

        var first = await app.ReceiveAsync("m1", new StockResult(order.Id, false, "Not enough stock", []));
        var second = await app.ReceiveAsync("m1", new StockResult(order.Id, false, "Not enough stock", []));

        Assert.Equal(AttemptOutcome.Handled, first);
        Assert.Equal(AttemptOutcome.Duplicate, second);
        var updated = (await browser.GetFromJsonAsync<OrderResponse>($"/api/orders/{order.Id}"))!;
        Assert.Equal(["Pending", "Rejected"], updated.Events.Select(e => e.Status));
    }

    [Fact]
    public async Task A_declined_payment_can_be_tried_again()
    {
        await using var app = new OrderApiFactory(postgres);
        var browser = await app.SignInAsync();
        var order = await app.PlaceReservedOrderAsync(browser);

        Assert.Equal(HttpStatusCode.PaymentRequired, (await PayAsync(browser, order, approve: false)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await PayAsync(browser, order, approve: true)).StatusCode);
        // A second click on "Pay" must not pay twice.
        Assert.Equal(HttpStatusCode.Conflict, (await PayAsync(browser, order, approve: true)).StatusCode);
    }

    [Fact]
    public async Task Cancelling_returns_the_stock_once()
    {
        await using var app = new OrderApiFactory(postgres);
        var browser = await app.SignInAsync();
        var order = await app.PlaceReservedOrderAsync(browser);

        Assert.Equal(HttpStatusCode.OK, (await CancelAsync(browser, order)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await CancelAsync(browser, order)).StatusCode);

        Assert.Equal(1, await CountCancelMessagesAsync(app));
    }

    [Fact]
    public async Task Paying_and_cancelling_at_the_same_moment_keeps_the_order_consistent()
    {
        await using var app = new OrderApiFactory(postgres);
        var browser = await app.SignInAsync();

        for (var i = 0; i < 10; i++)
        {
            var order = await app.PlaceReservedOrderAsync(browser);
            await Task.WhenAll(PayAsync(browser, order, true), CancelAsync(browser, order), CancelAsync(browser, order));

            // Whoever wins, an order is cancelled at most once and never paid after that.
            var steps = (await browser.GetFromJsonAsync<OrderResponse>($"/api/orders/{order.Id}"))!
                .Events.Select(e => e.Status).ToList();
            Assert.InRange(steps.Count(s => s == "Cancelled"), 0, 1);
            Assert.True(steps[^1] is "Paid" or "Cancelled");
        }

        var cancelled = await app.UseDatabaseAsync(db => db.Orders.CountAsync(o => o.Status == OrderStatus.Cancelled));
        Assert.Equal(cancelled, await CountCancelMessagesAsync(app));
    }

    [Fact]
    public async Task Unpaid_orders_are_cancelled_after_15_minutes()
    {
        await using var app = new OrderApiFactory(postgres);
        var browser = await app.SignInAsync();
        var late = await app.PlaceReservedOrderAsync(browser);
        var recent = await app.PlaceReservedOrderAsync(browser);
        await app.UseDatabaseAsync(db => db.Orders.Where(o => o.Id == late.Id).ExecuteUpdateAsync(
            set => set.SetProperty(o => o.CreatedAt, DateTime.UtcNow.AddMinutes(-16))));

        await app.UseDatabaseAsync(async db =>
        {
            await UnpaidOrderCleaner.CancelUnpaidAsync(
                db, app.Services.GetRequiredService<OrderNotifier>(), CancellationToken.None);
            return true;
        });

        var orders = (await browser.GetFromJsonAsync<List<OrderResponse>>("/api/orders"))!;
        Assert.Equal("Cancelled", orders.Single(o => o.Id == late.Id).Status);
        Assert.Equal("AwaitingPayment", orders.Single(o => o.Id == recent.Id).Status);
    }

    [Fact]
    public async Task Orders_from_the_first_version_survive_the_update()
    {
        var options = PostgresFixture.Options<OrdersDbContext>(postgres.NewDatabase());
        await using var db = new OrdersDbContext(options);
        await db.Database.MigrateAsync("Initial");
        await db.Database.ExecuteSqlRawAsync("""
            INSERT INTO "Orders" ("Id", "CustomerName", "ProductId", "Quantity", "Status", "RejectionReason", "CreatedAt")
            VALUES ('11111111-1111-1111-1111-111111111111', 'Test', 'mouse', 3, 'Confirmed', NULL, now()),
                   ('22222222-2222-2222-2222-222222222222', 'Test', 'mouse', 90, 'Rejected', 'Not enough stock', now());
            INSERT INTO "OutboxMessages" ("Id", "Queue", "Body", "CreatedAt")
            VALUES (gen_random_uuid(), 'order-placed', '{{"OrderId":"11111111-1111-1111-1111-111111111111"}}', now());
            """);

        await db.Database.MigrateAsync();

        var orders = await db.Orders.OrderBy(o => o.Id).ToListAsync();
        Assert.Equal([OrderStatus.Delivered, OrderStatus.Rejected], orders.Select(o => o.Status));
        Assert.Equal([3, 90], orders.Select(o => Assert.Single(o.Lines).Quantity));
        Assert.Equal("Not enough stock", Assert.Single(orders[1].Events).Note);
        Assert.Equal(orders[0].Id, (await db.Set<OutboxMessage>().SingleAsync()).OrderId);
    }

    private static Task<HttpResponseMessage> PayAsync(HttpClient browser, OrderResponse order, bool approve) =>
        browser.PostAsJsonAsync($"/api/orders/{order.Id}/pay", new PayRequest(approve));

    private static Task<HttpResponseMessage> CancelAsync(HttpClient browser, OrderResponse order) =>
        browser.PostAsync($"/api/orders/{order.Id}/cancel", null);

    private static Task<int> CountCancelMessagesAsync(OrderApiFactory app) =>
        app.UseDatabaseAsync(db => db.Set<OutboxMessage>().CountAsync(m => m.Queue == QueueNames.OrderCancelled));
}
