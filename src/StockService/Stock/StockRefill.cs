using Microsoft.EntityFrameworkCore;
using StockService.Data;

namespace StockService.Stock;

/// <summary>
/// Plays the supplier of this demo shop. Products that are running low are filled up again,
/// so the shop does not stay sold out after many visitors.
/// </summary>
public class StockRefill(IServiceScopeFactory scopeFactory, ILogger<StockRefill> logger) : BackgroundService
{
    private static readonly TimeSpan CheckInterval = TimeSpan.FromMinutes(10);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await using var scope = scopeFactory.CreateAsyncScope();
                var refilled = await RefillAsync(scope.ServiceProvider.GetRequiredService<StockDbContext>(), stoppingToken);
                if (refilled > 0)
                {
                    await scope.ServiceProvider.GetRequiredService<StockNotifier>().StockChangedAsync(stoppingToken);
                }
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogWarning("Could not refill the stock, will retry: {Error}", ex.Message);
            }

            await Task.Delay(CheckInterval, stoppingToken);
        }
    }

    /// <summary>Fills products that are below a third of their full stock. One statement, so orders cannot get in between.</summary>
    public static Task<int> RefillAsync(StockDbContext db, CancellationToken cancellationToken) =>
        db.Products
            .Where(p => p.Available * 3 < p.FullStock)
            .ExecuteUpdateAsync(set => set.SetProperty(p => p.Available, p => p.FullStock), cancellationToken);
}
