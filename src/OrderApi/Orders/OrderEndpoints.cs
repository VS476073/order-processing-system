using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using OrderApi.Data;
using Shared;
using Shared.Contracts;
using Shared.Messaging;

namespace OrderApi.Orders;

public record CreateOrderItem(
    [Required, StringLength(50)] string ProductId,
    [Range(1, 20, ErrorMessage = "You can order 1 to 20 of each product.")] int Quantity);

/// <summary>Failures that a visitor can cause on purpose from the live system page.</summary>
[JsonConverter(typeof(JsonStringEnumConverter<Scenario>))]
public enum Scenario
{
    Normal,
    CrashTwice,
    CrashAlways,
    DuplicateMessage
}

public record CreateOrderRequest(
    [Required(ErrorMessage = "Enter your name."), StringLength(100)] string CustomerName,
    [Required(ErrorMessage = "Enter your address."), StringLength(200)] string Address,
    [Required(ErrorMessage = "Enter your city."), StringLength(60)] string City,
    [Required(ErrorMessage = "Enter your PIN code."),
     RegularExpression("[1-9][0-9]{5}", ErrorMessage = "A PIN code has 6 digits and does not start with 0.")] string PinCode,
    [Required, Length(1, 20, ErrorMessage = "Your cart is empty or has more than 20 different products.")]
    List<CreateOrderItem> Items,
    DeliveryMethod Delivery = DeliveryMethod.Standard,
    Scenario Scenario = Scenario.Normal);

/// <summary>There is no real payment. The buyer picks which answer the "bank" should give.</summary>
public record PayRequest(bool Approve);

public static class OrderEndpoints
{
    public static void MapOrderEndpoints(this IEndpointRouteBuilder app)
    {
        var orders = app.MapGroup("/api/orders").RequireAuthorization();
        orders.MapPost("/", CreateAsync).RequireAuthorization(Policies.CanShop);
        orders.MapGet("/", ListMineAsync);
        orders.MapGet("/{id:guid}", GetAsync);
        orders.MapGet("/{id:guid}/trace", TraceAsync);
        orders.MapPost("/{id:guid}/pay", PayAsync);
        orders.MapPost("/{id:guid}/cancel", CancelAsync);
    }

    private static async Task<IResult> CreateAsync(
        CreateOrderRequest request, ClaimsPrincipal user, OrdersDbContext db, CancellationToken cancellationToken)
    {
        // The same product twice becomes one line.
        var items = request.Items
            .GroupBy(i => i.ProductId)
            .Select(g => new OrderedItem(g.Key, g.Sum(i => i.Quantity)))
            .ToList();

        var order = new Order
        {
            UserId = user.GetUserId(),
            CustomerName = request.CustomerName.Trim(),
            Address = request.Address.Trim(),
            City = request.City.Trim(),
            PinCode = request.PinCode,
            Delivery = request.Delivery,
            Lines = items.Select(i => new OrderLine { ProductId = i.ProductId, Quantity = i.Quantity }).ToList(),
            Events = [new OrderEvent { Status = OrderStatus.Pending }]
        };

        // One SaveChanges is one transaction: the order and its message are saved together
        // or not at all. OutboxPublisher sends the message afterwards.
        db.Orders.Add(order);
        var failAttempts = request.Scenario switch
        {
            Scenario.CrashTwice => 2,
            Scenario.CrashAlways => int.MaxValue,
            _ => 0
        };
        db.Add(OutboxMessage.Create(
            QueueNames.OrderPlaced,
            new OrderPlaced(order.Id, items, failAttempts),
            copies: request.Scenario == Scenario.DuplicateMessage ? 2 : 1));
        await db.SaveChangesAsync(cancellationToken);

        // 202 Accepted: the order is saved, but stock has not been checked yet.
        return Results.Accepted($"/api/orders/{order.Id}", OrderResponse.From(order, user));
    }

    private static async Task<IResult> ListMineAsync(
        ClaimsPrincipal user, OrdersDbContext db, CancellationToken cancellationToken)
    {
        var userId = user.GetUserId();
        var orders = await db.Orders.AsNoTracking()
            .Where(o => o.UserId == userId)
            .OrderByDescending(o => o.CreatedAt)
            .Take(50)
            .ToListAsync(cancellationToken);

        return Results.Ok(orders.Select(o => OrderResponse.From(o, user)));
    }

    private static async Task<IResult> GetAsync(
        Guid id, ClaimsPrincipal user, OrdersDbContext db, CancellationToken cancellationToken)
    {
        var order = await FindMineAsync(id, user, db, cancellationToken);
        return order is null ? Results.NotFound() : Results.Ok(OrderResponse.From(order, user));
    }

    private static async Task<IResult> TraceAsync(
        Guid id, ClaimsPrincipal user, OrdersDbContext db, CancellationToken cancellationToken) =>
        await FindMineAsync(id, user, db, cancellationToken) is null
            ? Results.NotFound()
            : Results.Ok(await MessageTrace.LoadAsync(db, id, cancellationToken));

    private static async Task<IResult> PayAsync(
        Guid id, PayRequest request, ClaimsPrincipal user, OrdersDbContext db,
        OrderNotifier notifier, CancellationToken cancellationToken)
    {
        var order = await FindMineAsync(id, user, db, cancellationToken);
        if (order is null)
        {
            return Results.NotFound();
        }

        if (request.Approve)
        {
            return await db.SaveStepAsync(order, order.TryMoveTo(OrderStatus.Paid), user, notifier, cancellationToken);
        }

        if (order.Status != OrderStatus.AwaitingPayment)
        {
            return OrderSteps.NotPossible();
        }

        // The order keeps its status, so the buyer can try again.
        order.Events.Add(new OrderEvent { Status = order.Status, Note = "Payment declined" });
        await db.SaveChangesAsync(cancellationToken);
        return Results.Problem("The payment was declined. You can try again.", statusCode: 402);
    }

    private static async Task<IResult> CancelAsync(
        Guid id, ClaimsPrincipal user, OrdersDbContext db,
        OrderNotifier notifier, CancellationToken cancellationToken)
    {
        var order = await FindMineAsync(id, user, db, cancellationToken);
        return order is null
            ? Results.NotFound()
            : await db.SaveStepAsync(order, db.TryCancel(order, "Cancelled by you"), user, notifier, cancellationToken);
    }

    // Somebody else's order gives "not found", the same as an order that does not exist.
    private static Task<Order?> FindMineAsync(
        Guid id, ClaimsPrincipal user, OrdersDbContext db, CancellationToken cancellationToken)
    {
        var userId = user.GetUserId();
        return db.Orders.FirstOrDefaultAsync(o => o.Id == id && o.UserId == userId, cancellationToken);
    }
}
