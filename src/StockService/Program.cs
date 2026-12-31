using Microsoft.EntityFrameworkCore;
using Shared;
using Shared.Contracts;
using Shared.Messaging;
using StockService.Data;
using StockService.Stock;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<StockDbContext>((provider, options) =>
    options.UseNpgsql(provider.GetRequiredService<IConfiguration>().GetDatabase("stock")));
builder.AddMessaging<StockDbContext>();
builder.Services.AddQueueConsumer<OrderPlaced, OrderPlacedHandler>(QueueNames.OrderPlaced);
builder.Services.AddQueueConsumer<OrderCancelled, OrderCancelledHandler>(QueueNames.OrderCancelled);

builder.Services.AddLiveUpdates<StockHub, StockChanged>("stock-changed", StockNotifier.TellBrowsersAsync);
builder.Services.AddSingleton<StockNotifier>();
builder.Services.AddHostedService<StockRefill>();

builder.AddShopAuth();
builder.Services.AddSignalR();
builder.Services.AddValidation();
builder.Services.AddProblemDetails();
builder.Services.AddHealthChecks();

var app = builder.Build();

// Fine for one instance. With several, run migrations as a separate deployment step.
await using (var scope = app.Services.CreateAsyncScope())
{
    await scope.ServiceProvider.GetRequiredService<StockDbContext>().Database.MigrateAsync();
}

app.UseAuthentication();
app.UseAuthorization();

app.MapProductEndpoints();
app.MapHub<StockHub>("/hubs/stock");
app.MapHealthChecks("/health");

app.Run();
