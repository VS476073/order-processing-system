using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using OrderApi.Data;
using Shared;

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

/// <summary>Tells the buyer and open dashboards that an order changed. The page then loads it again.</summary>
public class OrderNotifier(IHubContext<OrdersHub> hub)
{
    public async Task OrderChangedAsync(Order order, CancellationToken cancellationToken)
    {
        await hub.Clients.Group(OrdersHub.AdminGroup).SendAsync("orderUpdated", cancellationToken);
        if (order.UserId is { } userId)
        {
            await hub.Clients.User(userId.ToString()).SendAsync("orderUpdated", cancellationToken);
        }
    }
}
