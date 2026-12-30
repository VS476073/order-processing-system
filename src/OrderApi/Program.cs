using Microsoft.EntityFrameworkCore;
using OrderApi.Data;
using OrderApi.Orders;
using Shared;
using Shared.Contracts;
using Shared.Messaging;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<OrdersDbContext>((provider, options) =>
    options.UseNpgsql(provider.GetRequiredService<IConfiguration>().GetConnectionString("Database")));
builder.AddMessaging<OrdersDbContext>();
builder.Services.AddQueueConsumer<StockResult, StockResultHandler>(QueueNames.StockResult);
builder.Services.AddSignalR();
builder.Services.AddValidation();
builder.Services.AddCors();
builder.Services.AddHealthChecks();

var app = builder.Build();
app.UseWebCors();

// Fine for one instance. With several, run migrations as a separate deployment step.
await using (var scope = app.Services.CreateAsyncScope())
{
    await scope.ServiceProvider.GetRequiredService<OrdersDbContext>().Database.MigrateAsync();
}

app.MapOrderEndpoints();
app.MapHub<OrdersHub>("/hubs/orders");
app.MapHealthChecks("/health");

app.Run();
