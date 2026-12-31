using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using OrderApi.Data;
using Shared;

namespace OrderApi.Accounts;

public record RegisterRequest(
    [Required(ErrorMessage = "Enter your name."), StringLength(60)] string Name,
    [Required(ErrorMessage = "Enter your email."), EmailAddress(ErrorMessage = "This email address is not complete."),
     StringLength(200)] string Email,
    [Required(ErrorMessage = "Choose a password."),
     StringLength(100, MinimumLength = 8, ErrorMessage = "Use at least 8 characters for the password.")] string Password);

public record LoginRequest(
    [Required(ErrorMessage = "Enter your email."), StringLength(200)] string Email,
    [Required(ErrorMessage = "Enter your password."), StringLength(100)] string Password);

public record AccountResponse(string Name, string Role);

public static class AccountEndpoints
{
    private const string RateLimit = "accounts";

    // Checked when the email is unknown, so both cases take the same time and the response
    // does not reveal which emails have an account.
    private static readonly string UnknownUserHash =
        new PasswordHasher<User>().HashPassword(null!, Guid.NewGuid().ToString());

    public static void AddAccounts(this IServiceCollection services)
    {
        services.AddSingleton<IPasswordHasher<User>, PasswordHasher<User>>();
        services.AddHostedService<AdminAccount>();

        // Slows down password guessing: 20 tries a minute for each visitor address.
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.AddPolicy(RateLimit, context => RateLimitPartition.GetFixedWindowLimiter(
                context.Request.Headers["X-Real-IP"].ToString(),
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1) }));
        });
    }

    public static void MapAccountEndpoints(this IEndpointRouteBuilder app)
    {
        var accounts = app.MapGroup("/api/auth");
        accounts.MapGet("/me", Me);
        accounts.MapPost("/logout", (HttpContext context) => context.SignOut());

        var limited = accounts.MapGroup("").RequireRateLimiting(RateLimit);
        limited.MapPost("/register", RegisterAsync);
        limited.MapPost("/login", LoginAsync);
        limited.MapPost("/guest", GuestAsync);
        limited.MapPost("/demo-admin", DemoAdmin);
    }

    private static IResult Me(ClaimsPrincipal user) =>
        user.Identity?.IsAuthenticated == true
            ? Results.Ok(new AccountResponse(user.Identity.Name!, user.FindFirstValue(ClaimTypes.Role)!))
            : Results.NoContent();

    private static async Task<IResult> RegisterAsync(
        RegisterRequest request, HttpContext context, OrdersDbContext db,
        IPasswordHasher<User> hasher, CancellationToken cancellationToken)
    {
        var email = NormalizeEmail(request.Email);
        if (await db.Users.AnyAsync(u => u.Email == email, cancellationToken))
        {
            return Results.Problem("This email already has an account. Sign in instead.", statusCode: 409);
        }

        var user = new User { Name = request.Name.Trim(), Email = email, Role = Roles.Customer };
        user.PasswordHash = hasher.HashPassword(user, request.Password);
        return await SaveAndSignInAsync(user, context, db, cancellationToken);
    }

    private static async Task<IResult> LoginAsync(
        LoginRequest request, HttpContext context, OrdersDbContext db,
        IPasswordHasher<User> hasher, CancellationToken cancellationToken)
    {
        var email = NormalizeEmail(request.Email);
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Email == email, cancellationToken);

        var check = hasher.VerifyHashedPassword(user!, user?.PasswordHash ?? UnknownUserHash, request.Password);
        if (user is null || check == PasswordVerificationResult.Failed)
        {
            return Results.Problem("The email or password is not correct.", statusCode: 401);
        }

        if (context.IsFromBackOffice() && user.Role != Roles.Admin)
        {
            return Results.Problem("This account is for the shop. The back office needs an admin account.", statusCode: 403);
        }

        context.SignIn(user.Id, user.Name, user.Role);
        return Results.Ok(new AccountResponse(user.Name, user.Role));
    }

    /// <summary>A new throwaway customer, so visitors can try the shop without signing up.</summary>
    private static Task<IResult> GuestAsync(
        HttpContext context, OrdersDbContext db, CancellationToken cancellationToken) =>
        SaveAndSignInAsync(new User { Name = "Guest", Role = Roles.Customer }, context, db, cancellationToken);

    /// <summary>Lets visitors look at the back office. This role cannot change anything.</summary>
    private static AccountResponse DemoAdmin(HttpContext context)
    {
        context.SignIn(Guid.Empty, "Visitor", Roles.Viewer);
        return new AccountResponse("Visitor", Roles.Viewer);
    }

    private static async Task<IResult> SaveAndSignInAsync(
        User user, HttpContext context, OrdersDbContext db, CancellationToken cancellationToken)
    {
        db.Users.Add(user);
        await db.SaveChangesAsync(cancellationToken);
        context.SignIn(user.Id, user.Name, user.Role);
        return Results.Ok(new AccountResponse(user.Name, user.Role));
    }

    public static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();
}
