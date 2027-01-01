using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using OrderApi.Accounts;
using Shared;
using Shared.Messaging;
using StockService.Data;
using StockService.Stock;

namespace OrderProcessing.Tests;

/// <summary>
/// Only the super admin gets into the back office. The addresses are read from the running services,
/// so an address that is added later without protection makes these tests fail.
/// </summary>
public class BackOfficeAccessTests(PostgresFixture postgres) : IClassFixture<PostgresFixture>
{
    [Fact]
    public async Task Order_api_refuses_everybody_but_the_admin()
    {
        await using var app = new OrderApiFactory(postgres);
        app.CreateBrowser();
        var closed = Addresses(app.Services, (_, path) =>
            path.StartsWith("/api/admin") || (path.StartsWith("/api/reviews") && path.EndsWith("/remove")));

        Assert.True(closed.Count >= 9);
        await AssertOnlyAdminAsync(app.CreateBrowser(), app.Services, closed);
    }

    [Fact]
    public async Task Stock_service_refuses_everybody_but_the_admin()
    {
        await using var app = new StockServiceFactory(postgres);
        app.CreateClient();
        var closed = Addresses(app.Services, (method, path) => path.StartsWith("/api/stock") || method == "POST");

        Assert.True(closed.Count >= 4);
        await AssertOnlyAdminAsync(app.CreateClient(), app.Services, closed);
    }

    [Fact]
    public async Task Nobody_gets_in_without_an_account()
    {
        await using var app = new OrderApiFactory(postgres);
        Assert.Equal(HttpStatusCode.NotFound, (await app.CreateStaffBrowser().PostAsync("/api/auth/demo-admin", null)).StatusCode);

        // Without the ADMIN_EMAIL and ADMIN_PASSWORD settings the answer says what is missing.
        var login = await app.CreateStaffBrowser().PostAsJsonAsync("/api/auth/login", new LoginRequest("a@example.com", "guess"));
        Assert.Equal(HttpStatusCode.ServiceUnavailable, login.StatusCode);
    }

    [Fact]
    public async Task A_new_admin_email_replaces_the_earlier_admin()
    {
        await using var app = new OrderApiFactory(postgres);
        app.CreateBrowser();
        foreach (var email in new[] { "first@example.com", "Second@example.com" })
        {
            var settings = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ADMIN_EMAIL"] = email, ["ADMIN_PASSWORD"] = "correct horse"
            }).Build();
            using var job = ActivatorUtilities.CreateInstance<AdminAccount>(app.Services, settings);
            await job.StartAsync(CancellationToken.None);
            await job.ExecuteTask!;
        }

        async Task<HttpStatusCode> LoginAsync(string email) => (await app.CreateStaffBrowser()
            .PostAsJsonAsync("/api/auth/login", new LoginRequest(email, "correct horse"))).StatusCode;
        Assert.Equal(HttpStatusCode.Forbidden, await LoginAsync("first@example.com"));
        Assert.Equal(HttpStatusCode.OK, await LoginAsync("second@example.com"));
        Assert.Equal(1, await app.UseDatabaseAsync(db => db.Users.CountAsync(u => u.Role == Roles.Admin)));
    }

    private static async Task AssertOnlyAdminAsync(
        HttpClient browser, IServiceProvider services, List<(string Method, string Path)> addresses)
    {
        foreach (var (method, path) in addresses)
        {
            async Task<HttpStatusCode> AskAsync(string? role)
            {
                var request = new HttpRequestMessage(new HttpMethod(method), path) { Headers = { { "X-Area", "staff" } } };
                if (method == "POST")
                {
                    request.Content = JsonContent.Create(new { });
                }
                if (role is not null)
                {
                    request.Headers.Add("Cookie", CookieFor(role, services));
                }
                return (await browser.SendAsync(request)).StatusCode;
            }

            Assert.Equal((path, HttpStatusCode.Unauthorized), (path, await AskAsync(null)));
            Assert.Equal((path, HttpStatusCode.Forbidden), (path, await AskAsync(Roles.Customer)));
            // The visitor role that existed earlier. Its cookies were valid for 7 days.
            Assert.Equal((path, HttpStatusCode.Forbidden), (path, await AskAsync("Viewer")));
            Assert.DoesNotContain(await AskAsync(Roles.Admin), new[] { HttpStatusCode.Unauthorized, HttpStatusCode.Forbidden });
        }
    }

    private static List<(string Method, string Path)> Addresses(IServiceProvider services, Func<string, string, bool> isClosed) =>
        services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>()
            .SelectMany(endpoint => (endpoint.Metadata.GetMetadata<HttpMethodMetadata>()?.HttpMethods ?? [])
                .Select(method => (method, "/" + endpoint.RoutePattern.RawText!.Trim('/')
                    .Replace("{id:guid}", Guid.NewGuid().ToString())
                    .Replace("{orderId:guid}", Guid.NewGuid().ToString())
                    .Replace("{id}", "mug"))))
            .Where(address => isClosed(address.Item1, address.Item2))
            .ToList();

    /// <summary>A real, correctly signed back office cookie for any role.</summary>
    private static string CookieFor(string role, IServiceProvider services)
    {
        var context = new DefaultHttpContext { RequestServices = services };
        context.Request.Headers["X-Area"] = "staff";
        context.SignIn(Guid.NewGuid(), "Somebody", role);
        return context.Response.Headers.SetCookie.ToString().Split(';')[0];
    }

    private class StockServiceFactory(PostgresFixture postgres) : WebApplicationFactory<StockDbContext>
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            var database = postgres.NewDatabase();
            builder.UseSetting("DATABASE_URL_UNPOOLED", "postgresql://unused");
            builder.UseSetting("CLOUDAMQP_URL", "amqp://unused");
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<DbContextOptions<StockDbContext>>();
                services.AddSingleton(PostgresFixture.Options<StockDbContext>(database));
                services.RemoveAll<IHostedService>();
                services.AddSingleton<ILiveUpdates<StockChanged>>(new NoLiveUpdates<StockChanged>());
            });
        }
    }
}
