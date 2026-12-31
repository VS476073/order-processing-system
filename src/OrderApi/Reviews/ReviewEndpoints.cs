using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using OrderApi.Data;
using Shared;

namespace OrderApi.Reviews;

public record WriteReviewRequest(
    [Range(1, 5, ErrorMessage = "Choose 1 to 5 stars.")] int Rating,
    [Required(ErrorMessage = "Write a few words."),
     StringLength(600, MinimumLength = 10, ErrorMessage = "Write 10 to 600 characters."),
     RegularExpression(@"(?is)(?!.*(https?:|www\.)).*", ErrorMessage = "Links are not allowed in a review.")]
    string Text);

public record ReviewResponse(Guid Id, string BuyerName, int Rating, string Text, DateTime CreatedAt, bool IsMine);

public record ProductReviews(List<ReviewResponse> Reviews, bool CanReview);

public record RatingSummary(string ProductId, double Average, int Count);

public static class ReviewEndpoints
{
    public static void MapReviewEndpoints(this IEndpointRouteBuilder app)
    {
        var reviews = app.MapGroup("/api/reviews");
        reviews.MapGet("/", SummariesAsync);
        reviews.MapGet("/{productId}", ListAsync);
        reviews.MapPost("/{productId}", WriteAsync).RequireAuthorization(Policies.CanShop);
        reviews.MapPost("/{id:guid}/remove", RemoveAsync).RequireAuthorization(Policies.CanManage);
    }

    private static async Task<IResult> SummariesAsync(OrdersDbContext db, CancellationToken cancellationToken) =>
        Results.Ok(await db.Reviews
            .GroupBy(r => r.ProductId)
            .Select(g => new RatingSummary(g.Key, g.Average(r => r.Rating), g.Count()))
            .ToListAsync(cancellationToken));

    private static async Task<IResult> ListAsync(
        string productId, ClaimsPrincipal user, OrdersDbContext db, CancellationToken cancellationToken)
    {
        var userId = user.Identity?.IsAuthenticated == true ? user.GetUserId() : (Guid?)null;
        var reviews = await db.Reviews.AsNoTracking()
            .Where(r => r.ProductId == productId)
            .OrderByDescending(r => r.CreatedAt)
            .Take(50)
            .ToListAsync(cancellationToken);

        return Results.Ok(new ProductReviews(
            reviews.Select(r => new ReviewResponse(
                r.Id, r.BuyerName, r.Rating, r.Text, r.CreatedAt, r.UserId == userId)).ToList(),
            CanReview: userId is { } id && await HasReceivedAsync(db, id, productId, cancellationToken)));
    }

    /// <summary>Writing again replaces the buyer's earlier review.</summary>
    private static async Task<IResult> WriteAsync(
        string productId, WriteReviewRequest request, ClaimsPrincipal user,
        OrdersDbContext db, CancellationToken cancellationToken)
    {
        var userId = user.GetUserId();
        if (!await HasReceivedAsync(db, userId, productId, cancellationToken))
        {
            return Results.Problem("You can review a product after it was delivered to you.", statusCode: 403);
        }

        var review = await db.Reviews.FirstOrDefaultAsync(
            r => r.UserId == userId && r.ProductId == productId, cancellationToken);
        if (review is null)
        {
            db.Reviews.Add(new Review
            {
                ProductId = productId,
                UserId = userId,
                // Reviews are public, so only the first name is shown.
                BuyerName = user.Identity!.Name!.Split(' ')[0],
                Rating = request.Rating,
                Text = request.Text.Trim()
            });
        }
        else
        {
            review.Rating = request.Rating;
            review.Text = request.Text.Trim();
        }

        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            // A double click sent the same first review twice. The unique index kept one of them.
            return Results.Problem("Your review was already saved.", statusCode: 409);
        }

        return Results.NoContent();
    }

    private static async Task<IResult> RemoveAsync(Guid id, OrdersDbContext db, CancellationToken cancellationToken) =>
        await db.Reviews.Where(r => r.Id == id).ExecuteDeleteAsync(cancellationToken) == 0
            ? Results.NotFound()
            : Results.NoContent();

    private static Task<bool> HasReceivedAsync(
        OrdersDbContext db, Guid userId, string productId, CancellationToken cancellationToken) =>
        db.Orders.AnyAsync(
            o => o.UserId == userId && o.Status == OrderStatus.Delivered && o.Lines.Any(l => l.ProductId == productId),
            cancellationToken);
}
