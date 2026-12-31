using Microsoft.EntityFrameworkCore;
using OrderApi.Accounts;
using OrderApi.Admin;
using OrderApi.Data;
using OrderApi.Orders;
using OrderApi.Reviews;
using Shared;
using Shared.Contracts;
using Shared.Messaging;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<OrdersDbContext>((provider, options) =>
    options.UseNpgsql(provider.GetRequiredService<IConfiguration>().GetDatabase("orders")));
builder.AddMessaging<OrdersDbContext>();
builder.Services.AddQueueConsumer<StockResult, StockResultHandler>(QueueNames.StockResult);
builder.Services.AddLiveUpdates<OrdersHub, OrderChanged>("order-changed", OrderNotifier.TellBrowsersAsync);
builder.Services.AddSingleton<OrderNotifier>();
builder.Services.AddHostedService<OrderAutomation>();
builder.Services.AddHostedService<SampleOrders>();

builder.AddShopAuth();
builder.Services.AddAccounts();

builder.Services.AddSignalR();
builder.Services.AddValidation();
builder.Services.AddProblemDetails();
builder.Services.AddHealthChecks();

var app = builder.Build();

// Fine for one instance. With several, run migrations as a separate deployment step.
await using (var scope = app.Services.CreateAsyncScope())
{
    await scope.ServiceProvider.GetRequiredService<OrdersDbContext>().Database.MigrateAsync();
}

app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapAccountEndpoints();
app.MapOrderEndpoints();
app.MapReviewEndpoints();
app.MapAdminEndpoints();
app.MapHub<OrdersHub>("/hubs/orders");
app.MapHealthChecks("/health");

app.Run();
