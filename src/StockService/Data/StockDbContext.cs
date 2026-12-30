using Microsoft.EntityFrameworkCore;
using Shared.Messaging;

namespace StockService.Data;

public class StockDbContext(DbContextOptions<StockDbContext> options) : DbContext(options)
{
    public DbSet<Product> Products => Set<Product>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<Product>(entity =>
        {
            entity.Property(p => p.Id).HasMaxLength(50);
            entity.Property(p => p.Name).HasMaxLength(100);
            entity.HasData(
                new Product { Id = "keyboard", Name = "Mechanical keyboard", Available = 25 },
                new Product { Id = "mouse", Name = "Wireless mouse", Available = 40 },
                new Product { Id = "monitor", Name = "27-inch monitor", Available = 5 });
        });

        model.AddMessagingTables();
    }
}
