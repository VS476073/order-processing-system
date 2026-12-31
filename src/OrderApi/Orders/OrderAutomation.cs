using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using OrderApi.Data;

namespace OrderApi.Orders;

/// <summary>
/// Moves orders on when time has passed. Unpaid orders are cancelled, so they do not hold stock
/// forever. A demo courier ships and delivers paid orders, if an admin did not do it first.
/// </summary>
public class OrderAutomation(
    IServiceScopeFactory scopeFactory,
    ILogger<OrderAutomation> logger) : BackgroundService
{
    public static readonly TimeSpan PaymentTime = TimeSpan.FromMinutes(15);
    private static readonly TimeSpan CheckInterval = TimeSpan.FromSeconds(20);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await using var scope = scopeFactory.CreateAsyncScope();
                await RunAsync(
                    scope.ServiceProvider.GetRequiredService<OrdersDbContext>(),
                    scope.ServiceProvider.GetRequiredService<OrderNotifier>(), DateTime.UtcNow, stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                // For example, the buyer cancelled at this very moment. The next round looks again.
                logger.LogWarning("Could not move orders on, will retry: {Error}", ex.Message);
            }

            await Task.Delay(CheckInterval, stoppingToken);
        }
    }

    public static async Task RunAsync(
        OrdersDbContext db, OrderNotifier notifier, DateTime now, CancellationToken cancellationToken)
    {
        var paymentDeadline = now - PaymentTime;
        await MoveAsync(
            o => o.Status == OrderStatus.AwaitingPayment && o.CreatedAt < paymentDeadline,
            order => db.TryCancel(order, "Not paid within 15 minutes"));

        foreach (var method in Enum.GetValues<DeliveryMethod>())
        {
            var (toShip, toDeliver) = Delivery.DemoTimes(method);
            var paidBefore = now - toShip;
            var shippedBefore = now - toDeliver;

            // Delivering comes first, so that one round never does both steps of an order.
            await MoveAsync(
                o => o.Status == OrderStatus.Shipped && o.Delivery == method &&
                     o.Events.Any(e => e.Status == OrderStatus.Shipped && e.At < shippedBefore),
                order => order.TryMoveTo(OrderStatus.Delivered, "Handed over by the demo courier", now));
            await MoveAsync(
                o => o.Status == OrderStatus.Paid && o.Delivery == method && o.PaidAt < paidBefore,
                order => order.TryMoveTo(OrderStatus.Shipped, "Picked up by the demo courier", now));
        }

        async Task MoveAsync(Expression<Func<Order, bool>> isDue, Action<Order> move)
        {
            var due = await db.Orders.Where(isDue).OrderBy(o => o.CreatedAt).Take(50).ToListAsync(cancellationToken);
            foreach (var order in due)
            {
                move(order);
                await db.SaveChangesAsync(cancellationToken);
                await notifier.OrderChangedAsync(order, cancellationToken);
            }
        }
    }
}
