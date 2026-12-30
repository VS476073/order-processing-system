namespace Shared.Contracts;

/// <summary>Sent by the Order API when a new order is saved.</summary>
public record OrderPlaced(Guid OrderId, string ProductId, int Quantity);

/// <summary>Sent by the Stock service after it tried to reserve stock.</summary>
public record StockResult(Guid OrderId, bool Reserved, string? Reason);

public static class QueueNames
{
    public const string OrderPlaced = "order-placed";
    public const string StockResult = "stock-result";
}
