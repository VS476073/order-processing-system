using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Shared.Contracts;
using Shared.Messaging;
using StockService.Data;

namespace StockService.Stock;

/// <summary>Reserves stock for an order and queues the result for the Order API.</summary>
public class OrderPlacedHandler(
    StockDbContext db,
    IHubContext<StockHub> hub,
    ILogger<OrderPlacedHandler> logger) : IMessageHandler<OrderPlaced>
{
    public async Task HandleAsync(string messageId, OrderPlaced message, CancellationToken cancellationToken)
    {
        // The stock change, the processed id and the result message all commit together.
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);

        if (await db.Set<ProcessedMessage>().AnyAsync(m => m.MessageId == messageId, cancellationToken))
        {
            logger.LogInformation("Message {MessageId} was already handled, skipping", messageId);
            return;
        }

        var result = await ReserveAsync(message, cancellationToken);

        // If the same message is being handled twice at the same moment, the second save fails
        // on the primary key and its whole transaction, stock change included, is rolled back.
        db.Add(new ProcessedMessage { MessageId = messageId });
        db.Add(OutboxMessage.Create(QueueNames.StockResult, result));
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        if (result.Reserved)
        {
            await hub.Clients.All.SendAsync("stockUpdated", cancellationToken);
        }
    }

    private async Task<StockResult> ReserveAsync(OrderPlaced message, CancellationToken cancellationToken)
    {
        // Check and subtract in one SQL statement. Reading the stock first and saving it later
        // would let two orders both see the last item and both take it.
        var updatedRows = await db.Products
            .Where(p => p.Id == message.ProductId && p.Available >= message.Quantity)
            .ExecuteUpdateAsync(
                set => set.SetProperty(p => p.Available, p => p.Available - message.Quantity),
                cancellationToken);

        if (updatedRows == 1)
        {
            return new StockResult(message.OrderId, Reserved: true, Reason: null);
        }

        var productExists = await db.Products.AnyAsync(p => p.Id == message.ProductId, cancellationToken);
        return new StockResult(message.OrderId, Reserved: false,
            Reason: productExists ? "Not enough stock" : "Unknown product");
    }
}
