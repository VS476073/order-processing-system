using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using OrderApi.Accounts;
using OrderApi.Data;
using OrderApi.Orders;
using Shared;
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
            // Removes the queue reader and sender, the courier and the sample orders.
            services.RemoveAll<IHostedService>();
            services.AddSingleton<ILiveUpdates<OrderChanged>>(new NoLiveUpdates<OrderChanged>());
        });
    }

    /// <summary>A browser with its own cookies. The login cookie only travels over https.</summary>
    public HttpClient CreateBrowser() =>
        CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });

    /// <summary>A browser that is in the back office, which has its own sign-in cookie.</summary>
    public HttpClient CreateStaffBrowser()
    {
        var browser = CreateBrowser();
        browser.DefaultRequestHeaders.Add("X-Area", "staff");
        return browser;
    }

    /// <summary>A customer who shops as a guest.</summary>
    public async Task<HttpClient> SignInAsync()
    {
        var browser = CreateBrowser();
        (await browser.PostAsync("/api/auth/guest", null)).EnsureSuccessStatusCode();
        return browser;
    }

    public async Task<HttpClient> SignInAsAdminAsync()
    {
        await UseDatabaseAsync(async db =>
        {
            var admin = new User { Name = "Super admin", Email = "admin@example.com", Role = Roles.Admin };
            admin.PasswordHash = new PasswordHasher<User>().HashPassword(admin, "local-admin");
            db.Users.Add(admin);
            return await db.SaveChangesAsync();
        });
        var browser = CreateStaffBrowser();
        (await browser.PostAsJsonAsync("/api/auth/login", new LoginRequest("admin@example.com", "local-admin")))
            .EnsureSuccessStatusCode();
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
    public async Task<OrderResponse> PlaceReservedOrderAsync(
        HttpClient browser, DeliveryMethod delivery = DeliveryMethod.Standard)
    {
        var order = await PlaceOrderAsync(browser, delivery);
        await ReceiveAsync(Guid.NewGuid().ToString(),
            new StockResult(order.Id, true, null, [new ReservedItem("mug", "Ceramic mug", 499, 2)]));
        return (await browser.GetFromJsonAsync<OrderResponse>($"/api/orders/{order.Id}"))!;
    }

    public static CreateOrderRequest Request(params CreateOrderItem[] items) =>
        new("Asha", "1 Lake Road", "Jaipur", "302001", [.. items]);

    public static async Task<OrderResponse> PlaceOrderAsync(
        HttpClient browser, DeliveryMethod delivery = DeliveryMethod.Standard)
    {
        var response = await browser.PostAsJsonAsync("/api/orders",
            Request(new CreateOrderItem("mug", 2)) with { Delivery = delivery });
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<OrderResponse>())!;
    }
}

/// <summary>Stands in for the RabbitMQ exchange. There are no other copies to tell.</summary>
public class NoLiveUpdates<TUpdate> : ILiveUpdates<TUpdate>
{
    public Task SendAsync(TUpdate update, CancellationToken cancellationToken) => Task.CompletedTask;
}
