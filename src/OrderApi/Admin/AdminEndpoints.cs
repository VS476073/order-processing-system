using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using OrderApi.Data;
using OrderApi.Orders;
using Shared;

namespace OrderApi.Admin;

public record DaySales(DateOnly Day, decimal Revenue, int Orders);

public record ProductSales(string Name, int Units, decimal Revenue);

public record SalesResponse(
    decimal Revenue,
    int PaidOrders,
    decimal PreviousRevenue,
    int ToShip,
    List<DaySales> Days,
    List<ProductSales> TopProducts);

public record OrderPage(List<OrderResponse> Orders, int Total);

public static class AdminEndpoints
{
    /// <summary>The shop's own time zone decides which day a sale belongs to.</summary>
    private const string ShopTimeZone = "Asia/Kolkata";
    private const int PageSize = 20;

    public static void MapAdminEndpoints(this IEndpointRouteBuilder app)
    {
        var admin = app.MapGroup("/api/admin").RequireAuthorization(Policies.CanViewAdmin);
        admin.MapGet("/sales", SalesAsync);
        admin.MapGet("/orders", ListOrdersAsync);
        admin.MapTestOrders();
        admin.MapPost("/orders/{id:guid}/ship", (
            Guid id, ClaimsPrincipal user, OrdersDbContext db, OrderNotifier notifier, CancellationToken token) =>
            MoveAsync(id, order => order.TryMoveTo(OrderStatus.Shipped), user, db, notifier, token))
            .RequireAuthorization(Policies.CanManage);
        admin.MapPost("/orders/{id:guid}/deliver", (
            Guid id, ClaimsPrincipal user, OrdersDbContext db, OrderNotifier notifier, CancellationToken token) =>
            MoveAsync(id, order => order.TryMoveTo(OrderStatus.Delivered), user, db, notifier, token))
            .RequireAuthorization(Policies.CanManage);
        admin.MapPost("/orders/{id:guid}/cancel", (
            Guid id, ClaimsPrincipal user, OrdersDbContext db, OrderNotifier notifier, CancellationToken token) =>
            MoveAsync(id, order => db.TryCancel(order, "Cancelled by the shop"), user, db, notifier, token))
            .RequireAuthorization(Policies.CanManage);
    }

    private static async Task<IResult> MoveAsync(
        Guid id, Func<Order, bool> move, ClaimsPrincipal user, OrdersDbContext db,
        OrderNotifier notifier, CancellationToken cancellationToken)
    {
        // Sample orders took no stock, so changing them would only create wrong numbers.
        var order = await db.Orders.FirstOrDefaultAsync(o => o.Id == id && !o.IsSample, cancellationToken);
        return order is null
            ? Results.NotFound()
            : await db.SaveStepAsync(order, move(order), user, notifier, cancellationToken);
    }

    private static async Task<IResult> ListOrdersAsync(
        ClaimsPrincipal user, OrdersDbContext db, CancellationToken cancellationToken,
        OrderStatus? status = null, int page = 1)
    {
        var query = db.Orders.AsNoTracking().Where(o => status == null || o.Status == status);
        var total = await query.CountAsync(cancellationToken);
        var orders = await query
            .OrderByDescending(o => o.CreatedAt)
            .Skip((Math.Max(page, 1) - 1) * PageSize)
            .Take(PageSize)
            .ToListAsync(cancellationToken);

        return Results.Ok(new OrderPage(orders.Select(o => OrderResponse.From(o, user)).ToList(), total));
    }

    private static async Task<IResult> SalesAsync(
        OrdersDbContext db, CancellationToken cancellationToken, int days = 30)
    {
        days = Math.Clamp(days, 7, 90);
        var zone = TimeZoneInfo.FindSystemTimeZoneById(ShopTimeZone);
        var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, zone));
        var firstDay = today.AddDays(1 - days);
        var start = StartOfDay(firstDay, zone);
        var previousStart = StartOfDay(firstDay.AddDays(-days), zone);

        // A cancelled order was refunded, so it does not count as a sale.
        var sales = db.Orders.AsNoTracking()
            .Where(o => o.PaidAt != null && o.Status != OrderStatus.Cancelled);

        // PostgreSQL groups by local day, so only one row for each day travels to the service.
        var rows = await sales
            .Where(o => o.PaidAt >= start)
            .GroupBy(o => TimeZoneInfo.ConvertTimeBySystemTimeZoneId(o.PaidAt!.Value, ShopTimeZone).Date)
            .Select(g => new { Day = g.Key, Revenue = g.Sum(o => o.Total), Orders = g.Count() })
            .ToListAsync(cancellationToken);
        var byDay = rows.ToDictionary(r => DateOnly.FromDateTime(r.Day));

        var topProducts = await sales
            .Where(o => o.PaidAt >= start)
            .SelectMany(o => o.Lines)
            .GroupBy(l => l.ProductName ?? l.ProductId)
            .Select(g => new { Name = g.Key, Units = g.Sum(l => l.Quantity), Revenue = g.Sum(l => l.UnitPrice * l.Quantity) })
            .OrderByDescending(p => p.Revenue)
            .Take(6)
            .ToListAsync(cancellationToken);

        return Results.Ok(new SalesResponse(
            Revenue: rows.Sum(r => r.Revenue),
            PaidOrders: rows.Sum(r => r.Orders),
            PreviousRevenue: await sales.Where(o => o.PaidAt >= previousStart && o.PaidAt < start)
                .SumAsync(o => o.Total, cancellationToken),
            ToShip: await db.Orders.CountAsync(o => o.Status == OrderStatus.Paid && !o.IsSample, cancellationToken),
            // Days without a sale are included as zero, so the chart has no gaps.
            Days: Enumerable.Range(0, days).Select(firstDay.AddDays)
                .Select(day => byDay.TryGetValue(day, out var row)
                    ? new DaySales(day, row.Revenue, row.Orders)
                    : new DaySales(day, 0, 0))
                .ToList(),
            TopProducts: topProducts.Select(p => new ProductSales(p.Name, p.Units, p.Revenue)).ToList()));
    }

    private static DateTime StartOfDay(DateOnly day, TimeZoneInfo zone) =>
        TimeZoneInfo.ConvertTimeToUtc(day.ToDateTime(TimeOnly.MinValue), zone);
}
