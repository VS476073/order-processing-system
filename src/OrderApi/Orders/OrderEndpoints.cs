using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;
using OrderApi.Data;
using Shared.Contracts;
using Shared.Messaging;

namespace OrderApi.Orders;

public record CreateOrderRequest(
    [Required, StringLength(100)] string CustomerName,
    [Required, StringLength(50)] string ProductId,
    [Range(1, 100)] int Quantity);

public record OrderResponse(
    Guid Id,
    string CustomerName,
    string ProductId,
    int Quantity,
    string Status,
    string? RejectionReason,
    DateTime CreatedAt)
{
    public static OrderResponse From(Order order) => new(
        order.Id, order.CustomerName, order.ProductId, order.Quantity,
        order.Status.ToString(), order.RejectionReason, order.CreatedAt);
}

public static class OrderEndpoints
{
    public static void MapOrderEndpoints(this IEndpointRouteBuilder app)
    {
        var orders = app.MapGroup("/api/orders");
        orders.MapPost("/", CreateAsync);
        orders.MapGet("/", ListAsync);
        orders.MapGet("/{id:guid}", GetAsync);
    }

    private static async Task<IResult> CreateAsync(
        CreateOrderRequest request, OrdersDbContext db, CancellationToken cancellationToken)
    {
        var order = new Order
        {
            CustomerName = request.CustomerName.Trim(),
            ProductId = request.ProductId,
            Quantity = request.Quantity
        };

        // One SaveChanges is one transaction: the order and its message are saved together
        // or not at all. OutboxPublisher sends the message afterwards.
        db.Orders.Add(order);
        db.Add(OutboxMessage.Create(
            QueueNames.OrderPlaced, new OrderPlaced(order.Id, order.ProductId, order.Quantity)));
        await db.SaveChangesAsync(cancellationToken);

        // 202 Accepted: the order is saved, but stock has not been checked yet.
        return Results.Accepted($"/api/orders/{order.Id}", OrderResponse.From(order));
    }

    private static async Task<IResult> ListAsync(OrdersDbContext db, CancellationToken cancellationToken)
    {
        var orders = await db.Orders.AsNoTracking()
            .OrderByDescending(o => o.CreatedAt)
            .Take(50)
            .ToListAsync(cancellationToken);

        return Results.Ok(orders.Select(OrderResponse.From));
    }

    private static async Task<IResult> GetAsync(Guid id, OrdersDbContext db, CancellationToken cancellationToken)
    {
        var order = await db.Orders.AsNoTracking().FirstOrDefaultAsync(o => o.Id == id, cancellationToken);
        return order is null ? Results.NotFound() : Results.Ok(OrderResponse.From(order));
    }
}
