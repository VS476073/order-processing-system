using Azure.Messaging.ServiceBus;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Shared.Messaging;

/// <summary>
/// Reads unsent rows from the outbox table and sends them to Service Bus.
/// If Service Bus is down the rows stay in the table and are tried again.
/// </summary>
public class OutboxPublisher<TDbContext>(
    IServiceScopeFactory scopeFactory,
    ServiceBusClient client,
    ILogger<OutboxPublisher<TDbContext>> logger) : BackgroundService
    where TDbContext : DbContext
{
    private const int BatchSize = 20;
    private static readonly TimeSpan PollInterval = TimeSpan.FromMilliseconds(500);
    private static readonly TimeSpan RetryDelay = TimeSpan.FromSeconds(5);

    private readonly Dictionary<string, ServiceBusSender> _senders = [];

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            var delay = PollInterval;
            try
            {
                await PublishPendingAsync(stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogWarning("Could not send outbox messages, will retry: {Error}", ex.Message);
                delay = RetryDelay;
            }

            await Task.Delay(delay, stoppingToken);
        }
    }

    private async Task PublishPendingAsync(CancellationToken cancellationToken)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<TDbContext>();

        var pending = await db.Set<OutboxMessage>()
            .Where(m => m.SentAt == null)
            .OrderBy(m => m.CreatedAt)
            .Take(BatchSize)
            .ToListAsync(cancellationToken);

        foreach (var message in pending)
        {
            await GetSender(message.Queue).SendMessageAsync(
                new ServiceBusMessage(message.Body)
                {
                    MessageId = message.Id.ToString(),
                    ContentType = "application/json"
                },
                cancellationToken);

            // A crash between the send above and the save below means the message is sent
            // again on restart. That is why every consumer must ignore duplicates.
            message.SentAt = DateTime.UtcNow;
            await db.SaveChangesAsync(cancellationToken);
        }
    }

    private ServiceBusSender GetSender(string queue)
    {
        if (!_senders.TryGetValue(queue, out var sender))
        {
            sender = client.CreateSender(queue);
            _senders[queue] = sender;
        }

        return sender;
    }
}
