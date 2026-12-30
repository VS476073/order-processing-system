using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using RabbitMQ.Client;
using RabbitMQ.Client.Events;
using Shared.Contracts;

namespace Shared.Messaging;

/// <summary>
/// Reads messages from a queue and passes each one to its handler.
/// Success removes the message from the queue. After an error it waits 2 seconds in the retry queue
/// and comes back, and after MaxAttempts it goes to the dead-letter queue.
/// </summary>
public class QueueConsumer<TMessage>(
    string queue,
    RabbitMqConnection connection,
    IServiceScopeFactory scopeFactory,
    ILogger<QueueConsumer<TMessage>> logger) : BackgroundService
    where TMessage : IOrderMessage
{
    private const int MaxAttempts = 5;
    private const string AttemptHeader = "x-attempt";
    private static readonly TimeSpan ReconnectDelay = TimeSpan.FromSeconds(5);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await ReadUntilDisconnectedAsync(stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogWarning("Lost connection to {Queue}, will retry: {Error}", queue, ex.Message);
            }

            await Task.Delay(ReconnectDelay, stoppingToken);
        }
    }

    private async Task ReadUntilDisconnectedAsync(CancellationToken stoppingToken)
    {
        // Confirmations matter here too: a retry copy must be stored before the original is removed.
        await using var channel = await connection.OpenChannelAsync(
            new CreateChannelOptions(publisherConfirmationsEnabled: true, publisherConfirmationTrackingEnabled: true),
            stoppingToken);

        await channel.DeclareQueueAsync(queue, stoppingToken);
        await channel.BasicQosAsync(prefetchSize: 0, prefetchCount: 10, global: false, stoppingToken);

        var disconnected = new TaskCompletionSource();
        channel.ChannelShutdownAsync += (_, _) =>
        {
            disconnected.TrySetResult();
            return Task.CompletedTask;
        };

        var consumer = new AsyncEventingBasicConsumer(channel);
        consumer.ReceivedAsync += (_, delivery) => OnMessageAsync(channel, delivery, stoppingToken);

        // autoAck: false means RabbitMQ keeps the message until we say it was handled.
        await channel.BasicConsumeAsync(queue, autoAck: false, consumer, stoppingToken);
        await disconnected.Task.WaitAsync(stoppingToken);
    }

    private async Task OnMessageAsync(
        IChannel channel, BasicDeliverEventArgs delivery, CancellationToken cancellationToken)
    {
        var messageId = delivery.BasicProperties.MessageId;
        var message = Read(delivery.Body.Span);

        if (message is null || string.IsNullOrEmpty(messageId))
        {
            // Retrying cannot fix a message that is not readable, so skip the retries.
            logger.LogError("Message {MessageId} on {Queue} is not readable", messageId, queue);
            await channel.BasicRejectAsync(delivery.DeliveryTag, requeue: false, cancellationToken);
            return;
        }

        var attempt = delivery.BasicProperties.Headers?.TryGetValue(AttemptHeader, out var value) == true
            ? Convert.ToInt32(value)
            : 1;
        var startedAt = DateTime.UtcNow;
        AttemptOutcome outcome;
        string? error = null;

        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            outcome = await scope.ServiceProvider.GetRequiredService<MessageProcessor<TMessage>>()
                .ProcessAsync(messageId, message, attempt, cancellationToken);
        }
        catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogError(ex, "Attempt {Attempt} failed for message {MessageId} on {Queue}", attempt, messageId, queue);
            outcome = attempt < MaxAttempts ? AttemptOutcome.Failed : AttemptOutcome.DeadLettered;
            error = ex.Message;
        }

        switch (outcome)
        {
            case AttemptOutcome.Failed:
                await SendToRetryQueueAsync(channel, delivery, attempt + 1, cancellationToken);
                break;
            case AttemptOutcome.DeadLettered:
                await GiveUpAsync(message, cancellationToken);
                await channel.BasicRejectAsync(delivery.DeliveryTag, requeue: false, cancellationToken);
                break;
            default:
                await channel.BasicAckAsync(delivery.DeliveryTag, multiple: false, cancellationToken);
                break;
        }

        await SaveAttemptAsync(new MessageAttempt
        {
            MessageId = messageId,
            OrderId = message.OrderId,
            Queue = queue,
            Attempt = attempt,
            Outcome = outcome,
            Error = error?[..Math.Min(error.Length, 300)],
            StartedAt = startedAt
        }, cancellationToken);
    }

    /// <summary>
    /// Sends a copy with a higher attempt number, then removes the original. A crash in
    /// between leaves both, which is safe because the message id is the same.
    /// </summary>
    private async Task SendToRetryQueueAsync(
        IChannel channel, BasicDeliverEventArgs delivery, int nextAttempt, CancellationToken cancellationToken)
    {
        var properties = new BasicProperties
        {
            MessageId = delivery.BasicProperties.MessageId,
            ContentType = "application/json",
            Persistent = true,
            Headers = new Dictionary<string, object?> { [AttemptHeader] = nextAttempt }
        };
        await channel.BasicPublishAsync(
            "", QueueSetup.RetryQueue(queue), mandatory: true, properties, delivery.Body, cancellationToken);
        await channel.BasicAckAsync(delivery.DeliveryTag, multiple: false, cancellationToken);
    }

    private async Task GiveUpAsync(TMessage message, CancellationToken cancellationToken)
    {
        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            await scope.ServiceProvider.GetRequiredService<MessageProcessor<TMessage>>()
                .GiveUpAsync(message, cancellationToken);
        }
        catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogError(ex, "Could not report the failed message for order {OrderId}", message.OrderId);
        }
    }

    private async Task SaveAttemptAsync(MessageAttempt attempt, CancellationToken cancellationToken)
    {
        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<DbContext>();
            db.Add(attempt);
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
        {
            // The message itself is finished. Only the picture of it on the system page is incomplete.
            logger.LogWarning("Could not store attempt {Attempt}: {Error}", attempt.Attempt, ex.Message);
        }
    }

    private static TMessage? Read(ReadOnlySpan<byte> body)
    {
        try
        {
            return JsonSerializer.Deserialize<TMessage>(body);
        }
        catch (JsonException)
        {
            return default;
        }
    }
}
