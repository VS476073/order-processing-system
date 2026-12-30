namespace OrderApi.Data;

public class User
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public required string Name { get; init; }
    /// <summary>Empty for a guest. Always stored in lower case.</summary>
    public string? Email { get; init; }
    public string? PasswordHash { get; set; }
    public required string Role { get; set; }
    public DateTime CreatedAt { get; init; } = DateTime.UtcNow;
}
