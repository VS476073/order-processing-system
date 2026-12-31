using System.Security.Claims;
using OrderApi.Admin;
using OrderApi.Data;
using Shared;

namespace OrderApi.Orders;

public record OrderLineResponse(string ProductId, string? ProductName, int Quantity, decimal UnitPrice);

public record OrderEventResponse(string Status, string? Note, DateTime At);

public record OrderResponse(
    Guid Id,
    string CustomerName,
    string Address,
    string City,
    string PinCode,
    DeliveryMethod Delivery,
    decimal DeliveryFee,
    string Status,
    decimal Total,
    DateTime CreatedAt,
    bool IsSample,
    List<OrderLineResponse> Lines,
    List<OrderEventResponse> Events)
{
    public static OrderResponse From(Order order, ClaimsPrincipal viewer)
    {
        // Anyone can look at the back office, so it never shows a real buyer's details.
        var isTest = order.UserId is null && order.CustomerName == TestOrders.CustomerName;
        var hideBuyer = viewer.IsInRole(Roles.Viewer) && !order.IsSample && !isTest;

        return new OrderResponse(
            order.Id,
            hideBuyer ? "Name hidden" : order.CustomerName,
            hideBuyer ? "" : order.Address,
            hideBuyer ? "" : order.City,
            hideBuyer ? "" : order.PinCode,
            order.Delivery,
            order.DeliveryFee,
            order.Status.ToString(),
            order.Total,
            order.CreatedAt,
            order.IsSample,
            order.Lines.Select(l => new OrderLineResponse(l.ProductId, l.ProductName, l.Quantity, l.UnitPrice)).ToList(),
            order.Events.OrderBy(e => e.At).Select(e => new OrderEventResponse(e.Status.ToString(), e.Note, e.At)).ToList());
    }
}
