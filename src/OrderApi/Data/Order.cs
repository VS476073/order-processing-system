namespace OrderApi.Data;

public enum OrderStatus
{
    Pending,
    Confirmed,
    Rejected
}

public class Order
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public required string CustomerName { get; init; }
    public required string ProductId { get; init; }
    public required int Quantity { get; init; }
    public OrderStatus Status { get; private set; } = OrderStatus.Pending;
    public string? RejectionReason { get; private set; }
    public DateTime CreatedAt { get; init; } = DateTime.UtcNow;

    public void ApplyStockResult(bool reserved, string? reason)
    {
        Status = reserved ? OrderStatus.Confirmed : OrderStatus.Rejected;
        RejectionReason = reserved ? null : reason;
    }
}
