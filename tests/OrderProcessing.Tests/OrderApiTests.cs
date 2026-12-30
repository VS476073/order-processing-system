using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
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
        await using var app = CreateApp();

        var response = await app.CreateClient().PostAsJsonAsync("/api/orders",
            new CreateOrderRequest("Asha", "mouse", 3));

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        var order = (await response.Content.ReadFromJsonAsync<OrderResponse>())!;
        Assert.Equal("Pending", order.Status);

        await using var scope = app.Services.CreateAsyncScope();
        var outbox = await scope.ServiceProvider.GetRequiredService<OrdersDbContext>()
            .Set<OutboxMessage>().SingleAsync();
        Assert.Equal(QueueNames.OrderPlaced, outbox.Queue);
        Assert.Null(outbox.SentAt);
        Assert.Equal(new OrderPlaced(order.Id, "mouse", 3), JsonSerializer.Deserialize<OrderPlaced>(outbox.Body));
    }

    [Theory]
    [InlineData("", "mouse", 1)]
    [InlineData("Asha", "", 1)]
    [InlineData("Asha", "mouse", 0)]
    [InlineData("Asha", "mouse", 101)]
    public async Task Invalid_orders_are_refused(string customer, string productId, int quantity)
    {
        await using var app = CreateApp();
        var client = app.CreateClient();

        var response = await client.PostAsJsonAsync("/api/orders",
            new CreateOrderRequest(customer, productId, quantity));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Empty((await client.GetFromJsonAsync<List<OrderResponse>>("/api/orders"))!);
    }

    [Theory]
    [InlineData(true, null, "Confirmed")]
    [InlineData(false, "Not enough stock", "Rejected")]
    public async Task A_stock_result_updates_the_order(bool reserved, string? reason, string expectedStatus)
    {
        await using var app = CreateApp();
        var client = app.CreateClient();
        var order = await PlaceOrderAsync(client);

        await HandleAsync(app, "m1", new StockResult(order.Id, reserved, reason));

        var updated = (await client.GetFromJsonAsync<OrderResponse>($"/api/orders/{order.Id}"))!;
        Assert.Equal(expectedStatus, updated.Status);
        Assert.Equal(reason, updated.RejectionReason);
    }

    [Fact]
    public async Task A_message_id_that_was_already_handled_is_ignored()
    {
        await using var app = CreateApp();
        var client = app.CreateClient();
        var order = await PlaceOrderAsync(client);

        await HandleAsync(app, "m1", new StockResult(order.Id, true, null));
        await HandleAsync(app, "m1", new StockResult(order.Id, false, "Should be ignored"));

        var updated = (await client.GetFromJsonAsync<OrderResponse>($"/api/orders/{order.Id}"))!;
        Assert.Equal("Confirmed", updated.Status);
    }

    [Theory]
    [InlineData("https://shop.example", true)]
    [InlineData("https://other.example", false)]
    public async Task Only_the_configured_page_may_call_from_another_address(string origin, bool allowed)
    {
        await using var app = CreateApp().WithWebHostBuilder(builder =>
            builder.UseSetting("Cors:AllowedOrigin", "https://shop.example"));
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/orders");
        request.Headers.Add("Origin", origin);

        var response = await app.CreateClient().SendAsync(request);

        Assert.Equal(allowed, response.Headers.Contains("Access-Control-Allow-Origin"));
    }

    // OrdersDbContext only tells the factory which project to start.
    private WebApplicationFactory<OrdersDbContext> CreateApp() =>
        new WebApplicationFactory<OrdersDbContext>().WithWebHostBuilder(builder =>
        {
            builder.UseSetting("ConnectionStrings:Database", postgres.NewDatabase());
            // These tests need no Service Bus, so the background sender and reader are removed.
            builder.ConfigureServices(services => services.RemoveAll<IHostedService>());
        });

    private static async Task<OrderResponse> PlaceOrderAsync(HttpClient client)
    {
        var response = await client.PostAsJsonAsync("/api/orders", new CreateOrderRequest("Asha", "mouse", 1));
        return (await response.Content.ReadFromJsonAsync<OrderResponse>())!;
    }

    private static async Task HandleAsync(
        WebApplicationFactory<OrdersDbContext> app, string messageId, StockResult message)
    {
        await using var scope = app.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<IMessageHandler<StockResult>>()
            .HandleAsync(messageId, message, CancellationToken.None);
    }
}
