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
            entity.Property(p => p.Category).HasMaxLength(30);
            entity.Property(p => p.Description).HasMaxLength(300);
            entity.Property(p => p.Price).HasPrecision(12, 2);
            entity.HasData(Seed);
        });

        model.AddMessagingTables();
    }

    private static readonly Product[] Seed =
    [
        New("keyboard", "Mechanical keyboard", "Computer", 6499, 25,
            "Compact 75% layout with tactile switches and a solid metal plate. Works over USB-C or Bluetooth."),
        New("mouse", "Wireless mouse", "Computer", 1899, 40,
            "Quiet clicks and a shape that suits both hands. One charge lasts for weeks."),
        New("monitor", "27-inch monitor", "Computer", 18999, 5,
            "Sharp 1440p panel with thin edges. One USB-C cable carries the picture and charges your laptop."),
        New("webcam", "Full HD webcam", "Computer", 4299, 22,
            "Clear 1080p video in a dim room, two microphones and a cover for the lens."),
        New("headphones", "Noise-cancelling headphones", "Audio", 12999, 18,
            "Soft over-ear cushions and strong noise cancelling, for focused work in a loud place."),
        New("speakers", "Desktop speakers", "Audio", 5499, 14,
            "A small pair with full sound. Connect by cable or Bluetooth, with the volume knob on the front."),
        New("chair", "Ergonomic chair", "Furniture", 15999, 8,
            "Breathable mesh back with adjustable lumbar support, arms and seat height."),
        New("desk", "Standing desk", "Furniture", 27999, 6,
            "Moves from sitting to standing at the press of a button and remembers two heights."),
        New("lamp", "LED desk lamp", "Desk extras", 2799, 30,
            "Warm to cool light with a dimmer, on an arm that stays where you put it."),
        New("laptop-stand", "Aluminium laptop stand", "Desk extras", 1999, 35,
            "Lifts the screen to eye level and lets air flow under the laptop. Folds flat."),
        New("plant", "Desk plant", "Desk extras", 799, 12,
            "An easy snake plant in a clay pot. Needs little light and water every two weeks."),
        New("mug", "Ceramic mug", "Desk extras", 499, 60,
            "Holds 350 ml, keeps its heat and survives the dishwasher.")
    ];

    private static Product New(
        string id, string name, string category, decimal price, int available, string description) => new()
    {
        Id = id, Name = name, Category = category, Price = price, Available = available, FullStock = available, Description = description
    };
}
