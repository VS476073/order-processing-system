using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using OrderApi.Data;
using Shared.Contracts;
using Shared.Messaging;

namespace OrderApi.Orders;

/// <summary>What every status change has in common, for buyers, admins and the background job.</summary>
public static class OrderSteps
{
    /// <summary>Cancels the order and queues a message that gives its stock back.</summary>
    public static bool TryCancel(this OrdersDbContext db, Order order, string note)
    {
        var wasPaid = order.Status == OrderStatus.Paid;
        if (!order.TryMoveTo(OrderStatus.Cancelled, wasPaid ? $"{note}. Demo payment refunded" : note))
        {
            return false;
        }

        var items = order.Lines.Select(l => new OrderedItem(l.ProductId, l.Quantity)).ToList();
        db.Add(OutboxMessage.Create(QueueNames.OrderCancelled, new OrderCancelled(order.Id, items)));
        return true;
    }

    public static async Task<IResult> SaveStepAsync(
        this OrdersDbContext db, Order order, bool moved, ClaimsPrincipal user,
        OrderNotifier notifier, CancellationToken cancellationToken)
    {
        if (!moved)
        {
            return NotPossible();
        }

        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            // Another request changed this order after we loaded it, such as pay and cancel together.
            return NotPossible();
        }

        await notifier.OrderChangedAsync(order, cancellationToken);
        return Results.Ok(OrderResponse.From(order, user));
    }

    public static IResult NotPossible() =>
        Results.Problem("The order has changed, so this is no longer possible.", statusCode: 409);
}
