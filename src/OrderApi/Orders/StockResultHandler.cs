using Microsoft.EntityFrameworkCore;
using OrderApi.Data;
using Shared.Contracts;
using Shared.Messaging;

namespace OrderApi.Orders;

/// <summary>Stores the prices and asks for payment, or rejects the order. Then tells the buyer's browser.</summary>
public class StockResultHandler(OrdersDbContext db, OrderNotifier notifier) : IMessageHandler<StockResult>
{
    private Order? _order;

    public async Task HandleAsync(StockResult message, int attempt, CancellationToken cancellationToken)
    {
        _order = await db.Orders.FirstOrDefaultAsync(o => o.Id == message.OrderId, cancellationToken)
            ?? throw new InvalidOperationException($"Order {message.OrderId} was not found.");
        _order.ApplyStockResult(message);
    }

    // Sent only after the commit, so the browser never shows a status that was not stored.
    public Task AfterCommitAsync(StockResult message, CancellationToken cancellationToken) =>
        notifier.OrderChangedAsync(_order!, cancellationToken);
}
