namespace StockService.Data;

public class Product
{
    public required string Id { get; init; }
    public required string Name { get; init; }
    public required int Available { get; set; }
}
