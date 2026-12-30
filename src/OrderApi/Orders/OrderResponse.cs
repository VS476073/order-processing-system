using System.Security.Claims;
using OrderApi.Data;
using Shared;

namespace OrderApi.Orders;

public record OrderLineResponse(string ProductId, string? ProductName, int Quantity, decimal UnitPrice);

public record OrderEventResponse(string Status, string? Note, DateTime At);

public record OrderResponse(
    Guid Id,
    string CustomerName,
    string City,
    string Status,
    decimal Total,
    DateTime CreatedAt,
    bool IsSample,
    List<OrderLineResponse> Lines,
    List<OrderEventResponse> Events)
{
    public static OrderResponse From(Order order, ClaimsPrincipal viewer)
    {
        // Anyone can open the demo dashboard, so it never shows a real buyer's details.
        var hideBuyer = viewer.IsInRole(Roles.Viewer) && !order.IsSample;

        return new OrderResponse(
            order.Id,
            hideBuyer ? "Hidden in the demo" : order.CustomerName,
            hideBuyer ? "" : order.City,
            order.Status.ToString(),
            order.Total,
            order.CreatedAt,
            order.IsSample,
            order.Lines.Select(l => new OrderLineResponse(l.ProductId, l.ProductName, l.Quantity, l.UnitPrice)).ToList(),
            order.Events.OrderBy(e => e.At).Select(e => new OrderEventResponse(e.Status.ToString(), e.Note, e.At)).ToList());
    }
}
