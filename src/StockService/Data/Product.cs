namespace StockService.Data;

public class Product
{
    public required string Id { get; init; }
    public required string Name { get; init; }
    public required string Category { get; init; }
    public required string Description { get; init; }
    public required decimal Price { get; set; }
    public required int Available { get; set; }
    /// <summary>How many the shop likes to have. StockRefill orders back up to this number.</summary>
    public required int FullStock { get; set; }
}
