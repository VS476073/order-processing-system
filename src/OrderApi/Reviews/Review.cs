namespace OrderApi.Reviews;

/// <summary>What a buyer thinks of a product that was delivered to them.</summary>
public class Review
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public required string ProductId { get; init; }
    public required Guid UserId { get; init; }
    public required string BuyerName { get; init; }
    public required int Rating { get; set; }
    public required string Text { get; set; }
    public DateTime CreatedAt { get; init; } = DateTime.UtcNow;
}
