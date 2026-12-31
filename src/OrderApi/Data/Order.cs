using OrderApi.Orders;
using Shared.Contracts;

namespace OrderApi.Data;

public enum OrderStatus
{
    Pending,
    AwaitingPayment,
    Paid,
    Shipped,
    Delivered,
    Rejected,
    Cancelled
}

public class OrderLine
{
    public required string ProductId { get; init; }
    public required int Quantity { get; init; }
    // Filled in when the Stock service reserves the item, and kept even if the price changes later.
    public string? ProductName { get; set; }
    public decimal UnitPrice { get; set; }
}

/// <summary>One step in the life of an order, shown on its timeline.</summary>
public class OrderEvent
{
    public required OrderStatus Status { get; init; }
    public string? Note { get; init; }
    public DateTime At { get; init; } = DateTime.UtcNow;
}

public class Order
{
    /// <summary>Every step that is allowed. Anything else is refused.</summary>
    private static readonly Dictionary<OrderStatus, OrderStatus[]> NextSteps = new()
    {
        [OrderStatus.Pending] = [OrderStatus.AwaitingPayment, OrderStatus.Rejected],
        [OrderStatus.AwaitingPayment] = [OrderStatus.Paid, OrderStatus.Cancelled],
        [OrderStatus.Paid] = [OrderStatus.Shipped, OrderStatus.Cancelled],
        [OrderStatus.Shipped] = [OrderStatus.Delivered],
        [OrderStatus.Delivered] = [],
        [OrderStatus.Rejected] = [],
        [OrderStatus.Cancelled] = []
    };

    public Guid Id { get; init; } = Guid.NewGuid();
    /// <summary>Empty for sample orders and for orders from before accounts existed.</summary>
    public Guid? UserId { get; init; }
    public required string CustomerName { get; init; }
    public string Address { get; init; } = "";
    public string City { get; init; } = "";
    public string PinCode { get; init; } = "";
    public DeliveryMethod Delivery { get; init; }
    public decimal DeliveryFee { get; private set; }
    public OrderStatus Status { get; private set; } = OrderStatus.Pending;
    public decimal Total { get; private set; }
    public DateTime CreatedAt { get; init; } = DateTime.UtcNow;
    public DateTime? PaidAt { get; private set; }
    /// <summary>Made up at startup so that the sales charts have something to show.</summary>
    public bool IsSample { get; init; }
    public List<OrderLine> Lines { get; init; } = [];
    public List<OrderEvent> Events { get; init; } = [];

    /// <summary>Moves the order to the next status, or returns false when that step is not allowed.</summary>
    public bool TryMoveTo(OrderStatus next, string? note = null, DateTime? at = null)
    {
        if (!NextSteps[Status].Contains(next))
        {
            return false;
        }

        var time = at ?? DateTime.UtcNow;
        Status = next;
        if (next == OrderStatus.Paid)
        {
            PaidAt = time;
        }

        Events.Add(new OrderEvent { Status = next, Note = note, At = time });
        return true;
    }

    public void ApplyStockResult(StockResult result, DateTime? at = null)
    {
        if (!result.Reserved)
        {
            TryMoveTo(OrderStatus.Rejected, result.Reason, at);
            return;
        }

        if (!TryMoveTo(OrderStatus.AwaitingPayment, at: at))
        {
            return;
        }

        foreach (var line in Lines)
        {
            var reserved = result.Items.Single(i => i.ProductId == line.ProductId);
            line.ProductName = reserved.Name;
            line.UnitPrice = reserved.UnitPrice;
        }

        var items = Lines.Sum(l => l.UnitPrice * l.Quantity);
        DeliveryFee = Orders.Delivery.Fee(Delivery, items);
        Total = items + DeliveryFee;
    }
}
