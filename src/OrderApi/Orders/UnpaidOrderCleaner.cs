using Microsoft.EntityFrameworkCore;
using OrderApi.Data;

namespace OrderApi.Orders;

/// <summary>Cancels orders that were not paid in time, so they do not hold stock forever.</summary>
public class UnpaidOrderCleaner(
    IServiceScopeFactory scopeFactory,
    ILogger<UnpaidOrderCleaner> logger) : BackgroundService
{
    public static readonly TimeSpan PaymentTime = TimeSpan.FromMinutes(15);
    private static readonly TimeSpan CheckInterval = TimeSpan.FromMinutes(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await using var scope = scopeFactory.CreateAsyncScope();
                await CancelUnpaidAsync(
                    scope.ServiceProvider.GetRequiredService<OrdersDbContext>(),
                    scope.ServiceProvider.GetRequiredService<OrderNotifier>(), stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                // For example, the buyer paid at this very moment. The next round looks again.
                logger.LogWarning("Could not cancel unpaid orders, will retry: {Error}", ex.Message);
            }

            await Task.Delay(CheckInterval, stoppingToken);
        }
    }

    public static async Task CancelUnpaidAsync(
        OrdersDbContext db, OrderNotifier notifier, CancellationToken cancellationToken)
    {
        var deadline = DateTime.UtcNow - PaymentTime;
        var unpaid = await db.Orders
            .Where(o => o.Status == OrderStatus.AwaitingPayment && o.CreatedAt < deadline)
            .Take(50)
            .ToListAsync(cancellationToken);

        foreach (var order in unpaid)
        {
            db.TryCancel(order, "Not paid within 15 minutes");
            await db.SaveChangesAsync(cancellationToken);
            await notifier.OrderChangedAsync(order, cancellationToken);
        }
    }
}
