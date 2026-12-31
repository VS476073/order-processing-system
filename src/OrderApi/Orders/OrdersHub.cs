using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using OrderApi.Data;
using Shared;
using Shared.Messaging;

namespace OrderApi.Orders;

/// <summary>Signed-in browsers connect here to receive "orderUpdated" events. They never send anything.</summary>
[Authorize]
public class OrdersHub : Hub
{
    public const string AdminGroup = "admin";

    public override async Task OnConnectedAsync()
    {
        if (Context.User!.IsInRole(Roles.Admin) || Context.User!.IsInRole(Roles.Viewer))
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, AdminGroup);
        }

        await base.OnConnectedAsync();
    }
}

public record OrderChanged(Guid? UserId);

/// <summary>Tells the buyer and open dashboards that an order changed. The page then loads it again.</summary>
public class OrderNotifier(ILiveUpdates<OrderChanged> updates)
{
    public Task OrderChangedAsync(Order order, CancellationToken cancellationToken) =>
        updates.SendAsync(new OrderChanged(order.UserId), cancellationToken);

    public static async Task TellBrowsersAsync(
        IHubClients browsers, OrderChanged update, CancellationToken cancellationToken)
    {
        await browsers.Group(OrdersHub.AdminGroup).SendAsync("orderUpdated", cancellationToken);
        if (update.UserId is { } userId)
        {
            await browsers.User(userId.ToString()).SendAsync("orderUpdated", cancellationToken);
        }
    }
}
