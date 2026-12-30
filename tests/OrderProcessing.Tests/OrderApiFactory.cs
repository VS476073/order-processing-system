using System.Net.Http.Json;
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

/// <summary>Runs the real Order API in memory, with its own empty database and without RabbitMQ.</summary>
public class OrderApiFactory(PostgresFixture postgres) : WebApplicationFactory<OrdersDbContext>
{
    private readonly string _database = postgres.NewDatabase();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("DATABASE_URL_UNPOOLED", "postgresql://unused");
        builder.UseSetting("CLOUDAMQP_URL", "amqp://unused");
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<OrdersDbContext>>();
            services.AddSingleton(PostgresFixture.Options<OrdersDbContext>(_database));
            // Removes the queue reader and sender, the cleaner and the sample orders.
            services.RemoveAll<IHostedService>();
        });
    }

    /// <summary>A browser with its own cookies. The login cookie only travels over https.</summary>
    public HttpClient CreateBrowser() =>
        CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });

    public async Task<HttpClient> SignInAsync(string endpoint = "guest")
    {
        var browser = CreateBrowser();
        (await browser.PostAsync($"/api/auth/{endpoint}", null)).EnsureSuccessStatusCode();
        return browser;
    }

    public async Task<T> UseDatabaseAsync<T>(Func<OrdersDbContext, Task<T>> use)
    {
        await using var scope = Services.CreateAsyncScope();
        return await use(scope.ServiceProvider.GetRequiredService<OrdersDbContext>());
    }

    public async Task<AttemptOutcome> ReceiveAsync(string messageId, StockResult message)
    {
        await using var scope = Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<MessageProcessor<StockResult>>()
            .ProcessAsync(messageId, message, attempt: 1, CancellationToken.None);
    }

    /// <summary>Places an order for 2 mugs and lets the Stock service "reserve" them at 499 each.</summary>
    public async Task<OrderResponse> PlaceReservedOrderAsync(HttpClient browser)
    {
        var order = await PlaceOrderAsync(browser);
        await ReceiveAsync(Guid.NewGuid().ToString(),
            new StockResult(order.Id, true, null, [new ReservedItem("mug", "Ceramic mug", 499, 2)]));
        return (await browser.GetFromJsonAsync<OrderResponse>($"/api/orders/{order.Id}"))!;
    }

    public static async Task<OrderResponse> PlaceOrderAsync(HttpClient browser)
    {
        var response = await browser.PostAsJsonAsync("/api/orders",
            new CreateOrderRequest("Asha", "Jaipur", [new CreateOrderItem("mug", 2)]));
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<OrderResponse>())!;
    }
}
