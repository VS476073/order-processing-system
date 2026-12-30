using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Shared.Contracts;
using Shared.Messaging;
using StockService.Data;

namespace StockService.Stock;

/// <summary>Reserves every item of an order, or none, and queues the result for the Order API.</summary>
public class OrderPlacedHandler(StockDbContext db, IHubContext<StockHub> hub) : IMessageHandler<OrderPlaced>
{
    private const string BeforeReserving = "before_reserving";

    public async Task HandleAsync(OrderPlaced message, int attempt, CancellationToken cancellationToken)
    {
        if (attempt <= message.FailAttempts)
        {
            throw new InvalidOperationException("Simulated crash, asked for on the live system page");
        }

        // If the last item is sold out, going back to the savepoint returns the items before it.
        var transaction = db.Database.CurrentTransaction!;
        await transaction.CreateSavepointAsync(BeforeReserving, cancellationToken);
        var result = await ReserveAsync(message, cancellationToken);
        if (!result.Reserved)
        {
            await transaction.RollbackToSavepointAsync(BeforeReserving, cancellationToken);
        }

        db.Add(OutboxMessage.Create(QueueNames.StockResult, result));
    }

    public Task AfterCommitAsync(OrderPlaced message, CancellationToken cancellationToken) =>
        hub.Clients.All.SendAsync("stockUpdated", cancellationToken);

    // Without an answer the order would stay Pending forever.
    public Task GiveUpAsync(OrderPlaced message, CancellationToken cancellationToken)
    {
        db.Add(OutboxMessage.Create(QueueNames.StockResult,
            new StockResult(message.OrderId, Reserved: false, Reason: "The stock check failed", Items: [])));
        return Task.CompletedTask;
    }

    private async Task<StockResult> ReserveAsync(OrderPlaced message, CancellationToken cancellationToken)
    {
        var reserved = new List<ReservedItem>();

        // Always in the same order. Two orders that lock the same products in a different
        // order would wait for each other forever (deadlock).
        foreach (var item in message.Items.OrderBy(i => i.ProductId, StringComparer.Ordinal))
        {
            // Check and subtract in one SQL statement. Reading the stock first and saving it later
            // would let two orders both see the last item and both take it.
            var updatedRows = await db.Products
                .Where(p => p.Id == item.ProductId && p.Available >= item.Quantity)
                .ExecuteUpdateAsync(
                    set => set.SetProperty(p => p.Available, p => p.Available - item.Quantity),
                    cancellationToken);

            var product = await db.Products.AsNoTracking()
                .FirstOrDefaultAsync(p => p.Id == item.ProductId, cancellationToken);

            if (updatedRows == 0)
            {
                return new StockResult(message.OrderId, Reserved: false,
                    Reason: product is null ? "Unknown product" : $"Not enough stock: {product.Name}", Items: []);
            }

            // The price comes from here, so a changed request in the browser cannot lower it.
            reserved.Add(new ReservedItem(item.ProductId, product!.Name, product.Price, item.Quantity));
        }

        return new StockResult(message.OrderId, Reserved: true, Reason: null, reserved);
    }
}
