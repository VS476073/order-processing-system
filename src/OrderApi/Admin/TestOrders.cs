using System.Security.Claims;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using OrderApi.Data;
using OrderApi.Orders;
using Shared.Contracts;
using Shared.Messaging;

namespace OrderApi.Admin;

/// <summary>Failures that can be caused on purpose from the message flow page.</summary>
[JsonConverter(typeof(JsonStringEnumConverter<Scenario>))]
public enum Scenario
{
    Normal,
    CrashTwice,
    CrashAlways,
    DuplicateMessage
}

public record TestOrderRequest(Scenario Scenario);

/// <summary>
/// The message flow page of the back office. A test order takes the same way as a real one, but belongs
/// to nobody. It is never paid, so after 15 minutes it is cancelled and its mug goes back in stock.
/// </summary>
public static class TestOrders
{
    public const string CustomerName = "Message test";

    public static void MapTestOrders(this RouteGroupBuilder admin)
    {
        admin.MapPost("/test-orders", CreateAsync);
        admin.MapGet("/orders/{id:guid}", GetAsync);
        admin.MapGet("/orders/{id:guid}/trace", (Guid id, OrdersDbContext db, CancellationToken token) =>
            MessageTrace.LoadAsync(db, id, token));
    }

    private static async Task<IResult> CreateAsync(
        TestOrderRequest request, ClaimsPrincipal user, OrdersDbContext db, CancellationToken cancellationToken)
    {
        var order = new Order
        {
            CustomerName = CustomerName,
            Lines = [new OrderLine { ProductId = "mug", Quantity = 1 }],
            Events = [new OrderEvent { Status = OrderStatus.Pending }]
        };
        var failAttempts = request.Scenario switch
        {
            Scenario.CrashTwice => 2,
            Scenario.CrashAlways => int.MaxValue,
            _ => 0
        };

        db.Orders.Add(order);
        db.Add(OutboxMessage.Create(
            QueueNames.OrderPlaced,
            new OrderPlaced(order.Id, [new OrderedItem("mug", 1)], failAttempts),
            copies: request.Scenario == Scenario.DuplicateMessage ? 2 : 1));
        await db.SaveChangesAsync(cancellationToken);

        return Results.Accepted($"/api/admin/orders/{order.Id}", OrderResponse.From(order, user));
    }

    private static async Task<IResult> GetAsync(
        Guid id, ClaimsPrincipal user, OrdersDbContext db, CancellationToken cancellationToken)
    {
        var order = await db.Orders.AsNoTracking().FirstOrDefaultAsync(o => o.Id == id, cancellationToken);
        return order is null ? Results.NotFound() : Results.Ok(OrderResponse.From(order, user));
    }
}
