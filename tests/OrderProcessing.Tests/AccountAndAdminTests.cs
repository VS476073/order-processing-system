using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using OrderApi.Accounts;
using OrderApi.Admin;
using OrderApi.Data;
using OrderApi.Orders;
using Shared;
using Shared.Messaging;
using Shared.Contracts;

namespace OrderProcessing.Tests;

public class AccountAndAdminTests(PostgresFixture postgres) : IClassFixture<PostgresFixture>
{
    [Fact]
    public async Task A_new_account_can_sign_in_with_the_right_password_only()
    {
        await using var app = new OrderApiFactory(postgres);
        var browser = app.CreateBrowser();

        var register = new RegisterRequest("Asha", "Asha@example.com", "correct horse");
        Assert.Equal(HttpStatusCode.OK, (await browser.PostAsJsonAsync("/api/auth/register", register)).StatusCode);
        Assert.Equal("Asha", (await browser.GetFromJsonAsync<AccountResponse>("/api/auth/me"))!.Name);
        Assert.Equal(HttpStatusCode.Conflict, (await browser.PostAsJsonAsync("/api/auth/register", register)).StatusCode);

        await browser.PostAsync("/api/auth/logout", null);
        Assert.Equal(HttpStatusCode.NoContent, (await browser.GetAsync("/api/auth/me")).StatusCode);

        var wrong = await browser.PostAsJsonAsync("/api/auth/login", new LoginRequest("asha@example.com", "wrong"));
        var unknown = await browser.PostAsJsonAsync("/api/auth/login", new LoginRequest("nobody@example.com", "wrong"));
        var right = await browser.PostAsJsonAsync("/api/auth/login", new LoginRequest(" asha@EXAMPLE.com", "correct horse"));
        Assert.Equal(HttpStatusCode.Unauthorized, wrong.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, unknown.StatusCode);
        Assert.Equal(HttpStatusCode.OK, right.StatusCode);
    }

    [Fact]
    public async Task Each_role_can_only_do_its_own_work()
    {
        await using var app = new OrderApiFactory(postgres);
        var customer = await app.SignInAsync();
        var order = await app.PlaceReservedOrderAsync(customer);
        await customer.PostAsJsonAsync($"/api/orders/{order.Id}/pay", new PayRequest(true));
        var viewer = await app.SignInAsync("demo-admin");
        var admin = await SignInAsAdminAsync(app);
        var ship = $"/api/admin/orders/{order.Id}/ship";

        Assert.Equal(HttpStatusCode.Unauthorized, (await app.CreateBrowser().GetAsync("/api/orders")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await customer.GetAsync("/api/admin/orders")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await customer.PostAsync(ship, null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await viewer.PostAsync(ship, null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await viewer.PostAsJsonAsync("/api/orders",
            OrderApiFactory.Request(new CreateOrderItem("mug", 1)))).StatusCode);

        // The demo admin sees the order, but not who bought it.
        var seen = Assert.Single((await viewer.GetFromJsonAsync<OrderPage>("/api/admin/orders?status=Paid"))!.Orders);
        Assert.Equal("Name hidden", seen.CustomerName);
        Assert.Equal(("", "", ""), (seen.Address, seen.City, seen.PinCode));

        Assert.Equal(HttpStatusCode.OK, (await admin.PostAsync(ship, null)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict,
            (await customer.PostAsync($"/api/orders/{order.Id}/cancel", null)).StatusCode);
    }

    [Fact]
    public async Task The_shop_and_the_back_office_have_separate_sign_ins()
    {
        await using var app = new OrderApiFactory(postgres);
        await SignInAsAdminAsync(app);
        var browser = await app.SignInAsync();
        await SendAsStaffAsync(browser, HttpMethod.Post, "/api/auth/demo-admin");

        var inShop = (await browser.GetFromJsonAsync<AccountResponse>("/api/auth/me"))!;
        var inOffice = (await (await SendAsStaffAsync(browser, HttpMethod.Get, "/api/auth/me"))
            .Content.ReadFromJsonAsync<AccountResponse>())!;
        Assert.Equal((Roles.Customer, Roles.Viewer), (inShop.Role, inOffice.Role));

        await SendAsStaffAsync(browser, HttpMethod.Post, "/api/auth/logout");
        Assert.Equal(HttpStatusCode.OK, (await browser.GetAsync("/api/orders")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized,
            (await SendAsStaffAsync(browser, HttpMethod.Get, "/api/admin/orders")).StatusCode);

        // A shop account cannot be used to get into the back office.
        await app.CreateBrowser().PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Asha", "asha@example.com", "correct horse"));
        var login = await app.CreateStaffBrowser().PostAsJsonAsync("/api/auth/login",
            new LoginRequest("asha@example.com", "correct horse"));
        Assert.Equal(HttpStatusCode.Forbidden, login.StatusCode);
    }

    [Theory]
    [InlineData(Scenario.CrashTwice, 2, 1)]
    [InlineData(Scenario.DuplicateMessage, 0, 2)]
    public async Task Visitors_can_send_a_test_order_that_fails_on_purpose(Scenario scenario, int crashes, int copies)
    {
        await using var app = new OrderApiFactory(postgres);
        var viewer = await app.SignInAsync("demo-admin");

        var response = await viewer.PostAsJsonAsync("/api/admin/test-orders", new TestOrderRequest(scenario));
        var order = (await response.Content.ReadFromJsonAsync<OrderResponse>())!;

        var message = await app.UseDatabaseAsync(db => db.Set<OutboxMessage>().SingleAsync());
        Assert.Equal((crashes, copies), (JsonSerializer.Deserialize<OrderPlaced>(message.Body)!.FailAttempts, message.Copies));
        Assert.Equal("Message test", (await viewer.GetFromJsonAsync<OrderResponse>($"/api/admin/orders/{order.Id}"))!.CustomerName);
        var trace = (await viewer.GetFromJsonAsync<MessageTrace>($"/api/admin/orders/{order.Id}/trace"))!;
        Assert.Equal(message.Id.ToString(), Assert.Single(trace.Sent).MessageId);

        // Customers cannot make the shop fail.
        var customer = await app.SignInAsync();
        Assert.Equal(HttpStatusCode.Forbidden,
            (await customer.PostAsJsonAsync("/api/admin/test-orders", new TestOrderRequest(scenario))).StatusCode);
    }

    [Fact]
    public async Task Sales_count_paid_orders_and_leave_out_refunds()
    {
        await using var app = new OrderApiFactory(postgres);
        var customer = await app.SignInAsync();
        foreach (var cancel in new[] { false, false, true })
        {
            var order = await app.PlaceReservedOrderAsync(customer);
            await customer.PostAsJsonAsync($"/api/orders/{order.Id}/pay", new PayRequest(true));
            if (cancel)
            {
                await customer.PostAsync($"/api/orders/{order.Id}/cancel", null);
            }
        }
        await app.PlaceReservedOrderAsync(customer); // Not paid

        var viewer = await app.SignInAsync("demo-admin");
        var sales = (await viewer.GetFromJsonAsync<SalesResponse>("/api/admin/sales?days=7"))!;

        Assert.Equal(2 * (998 + 79), sales.Revenue);
        Assert.Equal(2, sales.PaidOrders);
        Assert.Equal(2, sales.ToShip);
        Assert.Equal(7, sales.Days.Count);
        Assert.Equal(sales.Revenue, sales.Days[^1].Revenue);
        Assert.Equal(new ProductSales("Ceramic mug", 4, 1996), Assert.Single(sales.TopProducts));
    }

    [Fact]
    public async Task Sample_orders_are_added_only_once()
    {
        await using var app = new OrderApiFactory(postgres);
        await app.SignInAsync();

        var counts = new List<int>();
        for (var i = 0; i < 2; i++)
        {
            counts.Add(await app.UseDatabaseAsync(async db =>
            {
                await SampleOrders.AddMissingAsync(db, CancellationToken.None);
                return await db.Orders.CountAsync(o => o.IsSample && o.Status == OrderStatus.Delivered);
            }));
        }

        Assert.True(counts[0] >= 60);
        Assert.Equal(counts[0], counts[1]);
    }

    private static Task<HttpResponseMessage> SendAsStaffAsync(HttpClient browser, HttpMethod method, string path) =>
        browser.SendAsync(new HttpRequestMessage(method, path) { Headers = { { "X-Area", "staff" } } });

    private static async Task<HttpClient> SignInAsAdminAsync(OrderApiFactory app)
    {
        var browser = app.CreateStaffBrowser();
        await app.UseDatabaseAsync(async db =>
        {
            var admin = new User { Name = "Admin", Email = "admin@example.com", Role = Roles.Admin };
            admin.PasswordHash = new PasswordHasher<User>().HashPassword(admin, "local-admin");
            db.Users.Add(admin);
            return await db.SaveChangesAsync();
        });
        (await browser.PostAsJsonAsync("/api/auth/login", new LoginRequest("admin@example.com", "local-admin")))
            .EnsureSuccessStatusCode();
        return browser;
    }
}
