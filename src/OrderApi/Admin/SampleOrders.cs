using Microsoft.EntityFrameworkCore;
using OrderApi.Data;
using Shared.Contracts;

namespace OrderApi.Admin;

/// <summary>
/// Adds made-up orders for the last 60 days, so that the demo dashboard is not empty.
/// They are marked as samples everywhere, belong to nobody and take no stock.
/// </summary>
public class SampleOrders(IServiceScopeFactory scopeFactory, ILogger<SampleOrders> logger) : BackgroundService
{
    private const int Days = 60;

    private static readonly ReservedItem[] Products =
    [
        new("keyboard", "Mechanical keyboard", 6499, 1),
        new("mouse", "Wireless mouse", 1899, 1),
        new("headphones", "Noise-cancelling headphones", 12999, 1),
        new("lamp", "LED desk lamp", 2799, 1),
        new("laptop-stand", "Aluminium laptop stand", 1999, 1),
        new("monitor", "27-inch monitor", 18999, 1),
        new("mug", "Ceramic mug", 499, 2),
        new("chair", "Ergonomic chair", 15999, 1)
    ];

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            await AddMissingAsync(scope.ServiceProvider.GetRequiredService<OrdersDbContext>(), stoppingToken);
        }
        catch (DbUpdateException ex)
        {
            // Another copy of the service added the same orders at the same moment.
            logger.LogWarning("Sample orders were not added: {Error}", ex.Message);
        }
    }

    public static async Task AddMissingAsync(OrdersDbContext db, CancellationToken cancellationToken)
    {
        var existing = (await db.Orders.Where(o => o.IsSample).Select(o => o.Id).ToListAsync(cancellationToken)).ToHashSet();
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        // The day decides the "random" numbers and the ids, so running this again adds nothing twice.
        for (var day = today.AddDays(-Days); day < today; day = day.AddDays(1))
        {
            var random = new Random(day.DayNumber);
            var count = random.Next(1, 5);
            for (var i = 0; i < count; i++)
            {
                var order = Create(day, i, random);
                if (!existing.Contains(order.Id))
                {
                    db.Orders.Add(order);
                }
            }
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    private static Order Create(DateOnly day, int number, Random random)
    {
        var items = random.GetItems(Products, random.Next(1, 4)).DistinctBy(p => p.ProductId).ToList();
        var time = day.ToDateTime(new TimeOnly(random.Next(4, 18), random.Next(60)), DateTimeKind.Utc);

        var order = new Order
        {
            Id = new Guid(day.DayNumber, (short)number, 0, [0, 0, 0, 0, 0, 0, 0, 1]),
            CustomerName = "Sample customer",
            City = "Sample city",
            IsSample = true,
            CreatedAt = time,
            Lines = items.Select(i => new OrderLine { ProductId = i.ProductId, Quantity = i.Quantity }).ToList(),
            Events = [new OrderEvent { Status = OrderStatus.Pending, At = time }]
        };
        order.ApplyStockResult(new StockResult(order.Id, true, null, items), time.AddSeconds(2));
        order.TryMoveTo(OrderStatus.Paid, at: time.AddMinutes(2));
        order.TryMoveTo(OrderStatus.Shipped, at: time.AddHours(5));
        order.TryMoveTo(OrderStatus.Delivered, at: time.AddHours(20));
        return order;
    }
}
