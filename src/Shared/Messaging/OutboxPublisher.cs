using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using RabbitMQ.Client;

namespace Shared.Messaging;

/// <summary>
/// Reads unsent rows from the outbox table and sends them to RabbitMQ.
/// If RabbitMQ is down the rows stay in the table and are tried again.
/// </summary>
public class OutboxPublisher(
    IServiceScopeFactory scopeFactory,
    RabbitMqConnection connection,
    ILogger<OutboxPublisher> logger) : BackgroundService
{
    private const int BatchSize = 20;
    private static readonly TimeSpan PollInterval = TimeSpan.FromMilliseconds(500);
    private static readonly TimeSpan RetryDelay = TimeSpan.FromSeconds(5);

    // With confirmations on, a send only succeeds once RabbitMQ says it has the message.
    private static readonly CreateChannelOptions WithConfirmations = new(
        publisherConfirmationsEnabled: true, publisherConfirmationTrackingEnabled: true);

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
        var db = scope.ServiceProvider.GetRequiredService<DbContext>();

        var pending = await db.Set<OutboxMessage>()
            .Where(m => m.SentAt == null)
            .OrderBy(m => m.CreatedAt)
            .Take(BatchSize)
            .ToListAsync(cancellationToken);

        if (pending.Count == 0)
        {
            return;
        }

        await using var channel = await connection.OpenChannelAsync(WithConfirmations, cancellationToken);

        foreach (var message in pending)
        {
            await channel.DeclareQueueAsync(message.Queue, cancellationToken);
            for (var copy = 0; copy < message.Copies; copy++)
            {
                await channel.BasicPublishAsync(
                    exchange: "",
                    routingKey: message.Queue,
                    mandatory: true,
                    basicProperties: new BasicProperties
                    {
                        MessageId = message.Id.ToString(),
                        ContentType = "application/json",
                        Persistent = true
                    },
                    body: Encoding.UTF8.GetBytes(message.Body),
                    cancellationToken: cancellationToken);
            }

            // A crash between the send above and the save below means the message is sent
            // again on restart. That is why every consumer must ignore duplicates.
            message.SentAt = DateTime.UtcNow;
            await db.SaveChangesAsync(cancellationToken);
        }
    }
}
