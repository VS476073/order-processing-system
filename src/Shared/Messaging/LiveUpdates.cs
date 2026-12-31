using System.Text.Json;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using RabbitMQ.Client;
using RabbitMQ.Client.Events;

namespace Shared.Messaging;

/// <summary>Decides which browsers of a hub hear about an update.</summary>
public delegate Task TellBrowsers<in TUpdate>(IHubClients browsers, TUpdate update, CancellationToken cancellationToken);

public interface ILiveUpdates<in TUpdate>
{
    Task SendAsync(TUpdate update, CancellationToken cancellationToken);
}

/// <summary>
/// Tells every running copy of this service that something changed. A browser is connected to only
/// one copy, which may not be the copy that handled the change. The exchange gives each copy its
/// own message, and each copy then tells its own browsers.
/// </summary>
public class LiveUpdates<THub, TUpdate>(
    string exchange,
    TellBrowsers<TUpdate> tell,
    IHubContext<THub> hub,
    RabbitMqConnection connection,
    ILogger<LiveUpdates<THub, TUpdate>> logger) : BackgroundService, ILiveUpdates<TUpdate>
    where THub : Hub
{
    private static readonly TimeSpan ReconnectDelay = TimeSpan.FromSeconds(5);

    public async Task SendAsync(TUpdate update, CancellationToken cancellationToken)
    {
        try
        {
            await using var channel = await connection.OpenChannelAsync(null, cancellationToken);
            await DeclareAsync(channel, cancellationToken);
            await channel.BasicPublishAsync(
                exchange, routingKey: "", JsonSerializer.SerializeToUtf8Bytes(update), cancellationToken);
        }
        catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
        {
            // The change itself is already saved, so a lost update must not turn it into an error.
            logger.LogWarning("Could not reach the other copies on {Exchange}: {Error}", exchange, ex.Message);
            await tell(hub.Clients, update, cancellationToken);
        }
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await ListenUntilDisconnectedAsync(stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogWarning("Lost connection to {Exchange}, will retry: {Error}", exchange, ex.Message);
            }

            await Task.Delay(ReconnectDelay, stoppingToken);
        }
    }

    private async Task ListenUntilDisconnectedAsync(CancellationToken stoppingToken)
    {
        await using var channel = await connection.OpenChannelAsync(null, stoppingToken);
        await DeclareAsync(channel, stoppingToken);

        // A queue with a random name that belongs to this copy only and disappears with it.
        var queue = await channel.QueueDeclareAsync(cancellationToken: stoppingToken);
        await channel.QueueBindAsync(queue.QueueName, exchange, routingKey: "", cancellationToken: stoppingToken);

        var disconnected = new TaskCompletionSource();
        channel.ChannelShutdownAsync += (_, _) =>
        {
            disconnected.TrySetResult();
            return Task.CompletedTask;
        };

        var consumer = new AsyncEventingBasicConsumer(channel);
        consumer.ReceivedAsync += async (_, delivery) =>
        {
            var update = JsonSerializer.Deserialize<TUpdate>(delivery.Body.Span)!;
            await tell(hub.Clients, update, stoppingToken);
        };

        // autoAck: a missed update is not worth sending again. Pages load everything when they reconnect.
        await channel.BasicConsumeAsync(queue.QueueName, autoAck: true, consumer, stoppingToken);
        await disconnected.Task.WaitAsync(stoppingToken);
    }

    private Task DeclareAsync(IChannel channel, CancellationToken cancellationToken) =>
        channel.ExchangeDeclareAsync(exchange, ExchangeType.Fanout, durable: true, cancellationToken: cancellationToken);
}

public static class LiveUpdatesSetup
{
    public static void AddLiveUpdates<THub, TUpdate>(
        this IServiceCollection services, string exchange, TellBrowsers<TUpdate> tell)
        where THub : Hub
    {
        services.AddSingleton(provider =>
            ActivatorUtilities.CreateInstance<LiveUpdates<THub, TUpdate>>(provider, exchange, tell));
        services.AddSingleton<ILiveUpdates<TUpdate>>(provider =>
            provider.GetRequiredService<LiveUpdates<THub, TUpdate>>());
        services.AddHostedService(provider => provider.GetRequiredService<LiveUpdates<THub, TUpdate>>());
    }
}
