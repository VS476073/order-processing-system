using Microsoft.AspNetCore.SignalR;
using Shared.Messaging;

namespace StockService.Stock;

/// <summary>Browsers connect here to receive "stockUpdated" events. They never send anything.</summary>
public class StockHub : Hub;

public record StockChanged;

/// <summary>Tells every open page that prices or stock changed. The page then loads them again.</summary>
public class StockNotifier(ILiveUpdates<StockChanged> updates)
{
    public Task StockChangedAsync(CancellationToken cancellationToken) =>
        updates.SendAsync(new StockChanged(), cancellationToken);

    public static Task TellBrowsersAsync(
        IHubClients browsers, StockChanged update, CancellationToken cancellationToken) =>
        browsers.All.SendAsync("stockUpdated", cancellationToken);
}
