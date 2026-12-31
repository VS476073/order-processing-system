using Microsoft.EntityFrameworkCore;
using Shared.Contracts;
using Shared.Messaging;
using StockService.Data;

namespace StockService.Stock;

/// <summary>Puts the items of a cancelled order back in stock.</summary>
public class OrderCancelledHandler(StockDbContext db, StockNotifier notifier) : IMessageHandler<OrderCancelled>
{
    public async Task HandleAsync(OrderCancelled message, int attempt, CancellationToken cancellationToken)
    {
        foreach (var item in message.Items.OrderBy(i => i.ProductId, StringComparer.Ordinal))
        {
            await db.Products
                .Where(p => p.Id == item.ProductId)
                .ExecuteUpdateAsync(
                    set => set.SetProperty(p => p.Available, p => p.Available + item.Quantity),
                    cancellationToken);
        }
    }

    public Task AfterCommitAsync(OrderCancelled message, CancellationToken cancellationToken) =>
        notifier.StockChangedAsync(cancellationToken);
}
