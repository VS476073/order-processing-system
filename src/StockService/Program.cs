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
builder.Services.AddSignalR();
builder.Services.AddHealthChecks();

var app = builder.Build();

// Fine for one instance. With several, run migrations as a separate deployment step.
await using (var scope = app.Services.CreateAsyncScope())
{
    await scope.ServiceProvider.GetRequiredService<StockDbContext>().Database.MigrateAsync();
}

app.MapGet("/api/products", async (StockDbContext db, CancellationToken cancellationToken) =>
    await db.Products.AsNoTracking().OrderBy(p => p.Name).ToListAsync(cancellationToken));
app.MapHub<StockHub>("/hubs/stock");
app.MapHealthChecks("/health");

app.Run();
