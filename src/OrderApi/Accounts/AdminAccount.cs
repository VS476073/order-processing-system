using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using OrderApi.Data;
using Shared;

namespace OrderApi.Accounts;

/// <summary>
/// Creates the super admin from the ADMIN_EMAIL and ADMIN_PASSWORD settings.
/// The public code therefore never contains a password that works on the live site.
/// </summary>
public class AdminAccount(
    IServiceScopeFactory scopeFactory,
    IConfiguration configuration,
    IPasswordHasher<User> hasher,
    ILogger<AdminAccount> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var email = configuration["ADMIN_EMAIL"];
        var password = configuration["ADMIN_PASSWORD"];
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
        {
            logger.LogInformation("ADMIN_EMAIL and ADMIN_PASSWORD are not set, so no admin account was created");
            return;
        }

        try
        {
            await SaveAsync(AccountEndpoints.NormalizeEmail(email), password, stoppingToken);
        }
        catch (DbUpdateException ex)
        {
            // Another copy of the service created the account at the same moment.
            logger.LogWarning("The admin account was not saved: {Error}", ex.Message);
        }
    }

    private async Task SaveAsync(string email, string password, CancellationToken cancellationToken)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<OrdersDbContext>();

        var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email, cancellationToken);
        if (user is null)
        {
            user = new User { Name = "Super admin", Email = email, Role = Roles.Admin };
            db.Users.Add(user);
        }

        // Also covers a changed ADMIN_PASSWORD, and an email that somebody else signed up with first.
        if (user.PasswordHash is null ||
            hasher.VerifyHashedPassword(user, user.PasswordHash, password) == PasswordVerificationResult.Failed)
        {
            user.PasswordHash = hasher.HashPassword(user, password);
        }

        user.Role = Roles.Admin;

        // There is only one super admin. After a change of ADMIN_EMAIL the earlier one is a customer.
        foreach (var earlier in await db.Users.Where(u => u.Role == Roles.Admin && u.Email != email).ToListAsync(cancellationToken))
        {
            earlier.Role = Roles.Customer;
        }

        await db.SaveChangesAsync(cancellationToken);
    }
}
