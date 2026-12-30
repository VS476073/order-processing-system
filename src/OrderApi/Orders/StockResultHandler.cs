using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using OrderApi.Data;
using Shared.Contracts;
using Shared.Messaging;

namespace OrderApi.Orders;

/// <summary>Marks an order Confirmed or Rejected, then tells every open browser.</summary>
public class StockResultHandler(
    OrdersDbContext db,
    IHubContext<OrdersHub> hub,
    ILogger<StockResultHandler> logger) : IMessageHandler<StockResult>
{
    public async Task HandleAsync(string messageId, StockResult message, CancellationToken cancellationToken)
    {
        if (await db.Set<ProcessedMessage>().AnyAsync(m => m.MessageId == messageId, cancellationToken))
        {
            logger.LogInformation("Message {MessageId} was already handled, skipping", messageId);
            return;
        }

        var order = await db.Orders.FirstOrDefaultAsync(o => o.Id == message.OrderId, cancellationToken)
            ?? throw new InvalidOperationException($"Order {message.OrderId} was not found.");

        order.ApplyStockResult(message.Reserved, message.Reason);
        db.Add(new ProcessedMessage { MessageId = messageId });
        await db.SaveChangesAsync(cancellationToken);

        // Sent only after the save, so the browser never shows a status that was not stored.
        await hub.Clients.All.SendAsync("orderUpdated", OrderResponse.From(order), cancellationToken);
    }
}
