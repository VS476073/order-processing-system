using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace Shared;

public static class Roles
{
    public const string Customer = "Customer";
    public const string Admin = "Admin";
    /// <summary>The demo admin: may look at the dashboard but not change anything.</summary>
    public const string Viewer = "Viewer";
}

public static class Policies
{
    public const string CanShop = "can-shop";
    public const string CanViewAdmin = "can-view-admin";
    public const string CanManage = "can-manage";
}

/// <summary>
/// Login shared by both services. The Order API signs a token (JWT) and stores it in a cookie.
/// Each service checks the signature by itself, so the Stock service never has to call the Order API.
/// The shop and the back office have their own cookie, so opening one never signs you out of the other.
/// </summary>
public static class ShopAuth
{
    private const string ShopCookie = "shop_session";
    private const string StaffCookie = "staff_session";
    private const string Issuer = "order-processing-system";
    private static readonly TimeSpan SessionLength = TimeSpan.FromDays(7);

    public static void AddShopAuth(this IHostApplicationBuilder builder)
    {
        var key = SigningKey(builder.Configuration);

        builder.Services
            .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.MapInboundClaims = false;
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidIssuer = Issuer,
                    ValidAudience = Issuer,
                    IssuerSigningKey = key,
                    ValidAlgorithms = [SecurityAlgorithms.HmacSha256]
                };
                // Read the token from the cookie instead of the Authorization header.
                options.Events = new JwtBearerEvents
                {
                    OnMessageReceived = context =>
                    {
                        context.Token = context.Request.Cookies[CookieName(context.HttpContext)];
                        return Task.CompletedTask;
                    }
                };
            });

        builder.Services.AddAuthorizationBuilder()
            .AddPolicy(Policies.CanShop, policy => policy.RequireRole(Roles.Customer, Roles.Admin))
            .AddPolicy(Policies.CanViewAdmin, policy => policy.RequireRole(Roles.Admin, Roles.Viewer))
            .AddPolicy(Policies.CanManage, policy => policy.RequireRole(Roles.Admin));
    }

    public static void SignIn(this HttpContext context, Guid userId, string name, string role)
    {
        var configuration = context.RequestServices.GetRequiredService<IConfiguration>();
        var token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = Issuer,
            Audience = Issuer,
            Expires = DateTime.UtcNow + SessionLength,
            Subject = new ClaimsIdentity(
            [
                new Claim(ClaimTypes.NameIdentifier, userId.ToString()),
                new Claim(ClaimTypes.Name, name),
                new Claim(ClaimTypes.Role, role)
            ]),
            SigningCredentials = new SigningCredentials(SigningKey(configuration), SecurityAlgorithms.HmacSha256)
        });

        context.Response.Cookies.Append(CookieName(context), token, CookieSettings(SessionLength));
    }

    public static void SignOut(this HttpContext context) =>
        context.Response.Cookies.Delete(CookieName(context), CookieSettings(null));

    /// <summary>
    /// True for requests from the back office. It sends a header, or a query value for live updates,
    /// because browsers cannot add headers to a WebSocket. This only chooses the cookie and gives no rights.
    /// </summary>
    public static bool IsFromBackOffice(this HttpContext context) =>
        context.Request.Headers["X-Area"] == "staff" || context.Request.Query["area"] == "staff";

    private static string CookieName(HttpContext context) => context.IsFromBackOffice() ? StaffCookie : ShopCookie;

    public static Guid GetUserId(this ClaimsPrincipal user) =>
        Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);

    // HttpOnly: page scripts cannot read the token, so injected code cannot steal it.
    // SameSite=Strict: the browser does not send it with requests started by other websites.
    private static CookieOptions CookieSettings(TimeSpan? maxAge) => new()
    {
        HttpOnly = true,
        Secure = true,
        SameSite = SameSiteMode.Strict,
        MaxAge = maxAge
    };

    /// <summary>
    /// Both services need the same secret key. They already share one secret, the database
    /// address, so the key is derived from it with HKDF. The address cannot be read back from it.
    /// </summary>
    private static SymmetricSecurityKey SigningKey(IConfiguration configuration)
    {
        var secret = configuration["DATABASE_URL_UNPOOLED"]
            ?? throw new InvalidOperationException("DATABASE_URL_UNPOOLED, the PostgreSQL address, is missing.");

        return new SymmetricSecurityKey(HKDF.DeriveKey(
            HashAlgorithmName.SHA256, Encoding.UTF8.GetBytes(secret), outputLength: 32,
            info: Encoding.UTF8.GetBytes("login-token-signing-key")));
    }
}
