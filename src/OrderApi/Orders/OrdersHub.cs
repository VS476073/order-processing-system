using Microsoft.AspNetCore.SignalR;

namespace OrderApi.Orders;

/// <summary>Browsers connect here to receive "orderUpdated" events. They never send anything.</summary>
public class OrdersHub : Hub;
