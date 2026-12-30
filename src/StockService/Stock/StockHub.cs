using Microsoft.AspNetCore.SignalR;

namespace StockService.Stock;

/// <summary>Browsers connect here to receive "stockUpdated" events. They never send anything.</summary>
public class StockHub : Hub;
