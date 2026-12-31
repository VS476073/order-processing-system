using Microsoft.EntityFrameworkCore;
using OrderApi.Orders;
using OrderApi.Reviews;
using Shared.Messaging;

namespace OrderApi.Data;

public class OrdersDbContext(DbContextOptions<OrdersDbContext> options) : DbContext(options)
{
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<User> Users => Set<User>();
    public DbSet<Review> Reviews => Set<Review>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<User>(entity =>
        {
            entity.Property(u => u.Name).HasMaxLength(60);
            entity.Property(u => u.Email).HasMaxLength(200);
            entity.Property(u => u.Role).HasMaxLength(20);
            entity.HasIndex(u => u.Email).IsUnique();
        });

        model.Entity<Order>(entity =>
        {
            entity.Property(o => o.CustomerName).HasMaxLength(100);
            entity.Property(o => o.Address).HasMaxLength(200);
            entity.Property(o => o.City).HasMaxLength(60);
            entity.Property(o => o.PinCode).HasMaxLength(6);
            entity.Property(o => o.Delivery).HasConversion<string>().HasMaxLength(20).HasDefaultValue(DeliveryMethod.Standard);
            entity.Property(o => o.DeliveryFee).HasPrecision(12, 2);
            entity.Property(o => o.Status).HasConversion<string>().HasMaxLength(20);
            entity.Property(o => o.Total).HasPrecision(12, 2);
            entity.HasIndex(o => o.CreatedAt);
            entity.HasIndex(o => o.PaidAt);
            entity.HasOne<User>().WithMany().HasForeignKey(o => o.UserId);

            // PostgreSQL changes xmin on every update. If two requests load the same order and both
            // save it, the second one fails instead of overwriting the first (optimistic concurrency).
            entity.Property<uint>("Version").IsRowVersion();

            entity.OwnsMany(o => o.Lines, line =>
            {
                line.ToTable("OrderLines");
                line.Property(l => l.ProductId).HasMaxLength(50);
                line.Property(l => l.ProductName).HasMaxLength(100);
                line.Property(l => l.UnitPrice).HasPrecision(12, 2);
            });
            entity.OwnsMany(o => o.Events, step =>
            {
                step.ToTable("OrderEvents");
                step.Property(e => e.Status).HasConversion<string>().HasMaxLength(20);
                step.Property(e => e.Note).HasMaxLength(200);
            });
        });

        model.Entity<Review>(entity =>
        {
            entity.Property(r => r.ProductId).HasMaxLength(50);
            entity.Property(r => r.BuyerName).HasMaxLength(60);
            entity.Property(r => r.Text).HasMaxLength(600);
            entity.HasIndex(r => new { r.ProductId, r.CreatedAt });
            // One review for each buyer and product, also when two requests arrive together.
            entity.HasIndex(r => new { r.UserId, r.ProductId }).IsUnique();
            entity.HasOne<User>().WithMany().HasForeignKey(r => r.UserId);
        });

        model.AddMessagingTables();
    }
}
