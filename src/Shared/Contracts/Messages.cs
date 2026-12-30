namespace Shared.Contracts;

/// <summary>Every message is about one order, so its path through the system can be shown.</summary>
public interface IOrderMessage
{
    Guid OrderId { get; }
}

/// <summary>One product in an order. The buyer only chooses these two things, never the price.</summary>
public record OrderedItem(string ProductId, int Quantity);

/// <summary>A reserved product, with the name and price it had at that moment.</summary>
public record ReservedItem(string ProductId, string Name, decimal UnitPrice, int Quantity);

/// <summary>Sent by the Order API when a new order is saved.</summary>
/// <param name="FailAttempts">For the live system page: how many attempts should crash on purpose.</param>
public record OrderPlaced(Guid OrderId, List<OrderedItem> Items, int FailAttempts = 0) : IOrderMessage;

/// <summary>Sent by the Stock service after it tried to reserve every item of an order.</summary>
public record StockResult(Guid OrderId, bool Reserved, string? Reason, List<ReservedItem> Items) : IOrderMessage;

/// <summary>Sent by the Order API when an order with reserved stock is cancelled.</summary>
public record OrderCancelled(Guid OrderId, List<OrderedItem> Items) : IOrderMessage;

public static class QueueNames
{
    public const string OrderPlaced = "order-placed";
    public const string StockResult = "stock-result";
    public const string OrderCancelled = "order-cancelled";
}
