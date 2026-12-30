using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Shared;
using Shared.Messaging;
using StockService.Data;

namespace StockService.Stock;

public record CreateProductRequest(
    [Required, StringLength(100, MinimumLength = 2)] string Name,
    [Required, AllowedValues("Computer", "Audio", "Furniture", "Desk extras")] string Category,
    [Required, StringLength(300)] string Description,
    [Range(1, 1_000_000)] decimal Price,
    [Range(0, 10_000)] int Available);

public record ChangePriceRequest([Range(1, 1_000_000)] decimal Price);

public record AdjustStockRequest([Range(-10_000, 10_000)] int Change);

public static partial class ProductEndpoints
{
    public static void MapProductEndpoints(this IEndpointRouteBuilder app)
    {
        var products = app.MapGroup("/api/products");
        products.MapGet("/", ListAsync);

        // Only useful with an order id, which cannot be guessed, and it holds no personal data.
        app.MapGet("/api/stock/trace/{orderId:guid}", (Guid orderId, StockDbContext db, CancellationToken token) =>
            MessageTrace.LoadAsync(db, orderId, token)).RequireAuthorization();

        var manage = products.MapGroup("").RequireAuthorization(Policies.CanManage);
        manage.MapPost("/", CreateAsync);
        manage.MapPost("/{id}/price", ChangePriceAsync);
        manage.MapPost("/{id}/stock", AdjustStockAsync);
    }

    private static async Task<IResult> ListAsync(StockDbContext db, CancellationToken cancellationToken) =>
        Results.Ok(await db.Products.AsNoTracking().OrderBy(p => p.Name).ToListAsync(cancellationToken));

    private static async Task<IResult> CreateAsync(
        CreateProductRequest request, StockDbContext db, IHubContext<StockHub> hub, CancellationToken cancellationToken)
    {
        // "USB-C hub" becomes "usb-c-hub".
        var id = NotLetterOrDigit().Replace(request.Name.ToLowerInvariant(), "-").Trim('-');
        id = id[..Math.Min(id.Length, 50)];
        if (id == "" || await db.Products.AnyAsync(p => p.Id == id, cancellationToken))
        {
            return Results.Problem("Choose another name. This one is already used or has no letters.", statusCode: 409);
        }

        var product = new Product
        {
            Id = id,
            Name = request.Name.Trim(),
            Category = request.Category,
            Description = request.Description.Trim(),
            Price = request.Price,
            Available = request.Available
        };
        db.Products.Add(product);
        await db.SaveChangesAsync(cancellationToken);
        await hub.Clients.All.SendAsync("stockUpdated", cancellationToken);
        return Results.Created("/api/products", product);
    }

    private static async Task<IResult> ChangePriceAsync(
        string id, ChangePriceRequest request, StockDbContext db,
        IHubContext<StockHub> hub, CancellationToken cancellationToken)
    {
        // Orders that are already reserved keep the price they were reserved at.
        var rows = await db.Products.Where(p => p.Id == id)
            .ExecuteUpdateAsync(set => set.SetProperty(p => p.Price, request.Price), cancellationToken);
        return await AnswerAsync(rows, hub, cancellationToken);
    }

    private static async Task<IResult> AdjustStockAsync(
        string id, AdjustStockRequest request, StockDbContext db,
        IHubContext<StockHub> hub, CancellationToken cancellationToken)
    {
        // "Add 5", not "set to 12": orders may take stock while the admin is typing,
        // and setting a number would undo them.
        var rows = await db.Products.Where(p => p.Id == id && p.Available + request.Change >= 0)
            .ExecuteUpdateAsync(
                set => set.SetProperty(p => p.Available, p => p.Available + request.Change), cancellationToken);
        return await AnswerAsync(rows, hub, cancellationToken);
    }

    private static async Task<IResult> AnswerAsync(
        int changedRows, IHubContext<StockHub> hub, CancellationToken cancellationToken)
    {
        if (changedRows == 0)
        {
            return Results.Problem("The product does not exist, or has less stock than you want to remove.", statusCode: 409);
        }

        await hub.Clients.All.SendAsync("stockUpdated", cancellationToken);
        return Results.NoContent();
    }

    [GeneratedRegex("[^a-z0-9]+")]
    private static partial Regex NotLetterOrDigit();
}
