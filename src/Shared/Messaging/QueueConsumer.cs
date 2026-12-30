using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using RabbitMQ.Client;
using RabbitMQ.Client.Events;

namespace Shared.Messaging;

/// <summary>Handles one type of message. A new instance is created for each message.</summary>
public interface IMessageHandler<in TMessage>
{
    Task HandleAsync(string messageId, TMessage message, CancellationToken cancellationToken);
}

/// <summary>
/// Reads messages from a queue and passes each one to its handler.
/// Success removes the message from the queue. An error puts it back for another try,
/// and after MaxAttempts it goes to the dead-letter queue.
/// </summary>
public class QueueConsumer<TMessage>(
    string queue,
    RabbitMqConnection connection,
    IServiceScopeFactory scopeFactory,
    ILogger<QueueConsumer<TMessage>> logger) : BackgroundService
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

        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            var handler = scope.ServiceProvider.GetRequiredService<IMessageHandler<TMessage>>();
            await handler.HandleAsync(messageId, message, cancellationToken);
        }
        catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
        {
            await RetryOrDeadLetterAsync(channel, delivery, ex, cancellationToken);
            return;
        }

        await channel.BasicAckAsync(delivery.DeliveryTag, multiple: false, cancellationToken);
    }

    private async Task RetryOrDeadLetterAsync(
        IChannel channel, BasicDeliverEventArgs delivery, Exception error, CancellationToken cancellationToken)
    {
        var attempt = delivery.BasicProperties.Headers?.TryGetValue(AttemptHeader, out var value) == true
            ? Convert.ToInt32(value)
            : 1;

        logger.LogError(error, "Attempt {Attempt} failed for message {MessageId} on {Queue}",
            attempt, delivery.BasicProperties.MessageId, queue);

        if (attempt >= MaxAttempts)
        {
            await channel.BasicRejectAsync(delivery.DeliveryTag, requeue: false, cancellationToken);
            return;
        }

        // Send a copy with a higher attempt number, then remove the original. A crash in
        // between leaves both, which is safe because the message id is the same.
        var properties = new BasicProperties
        {
            MessageId = delivery.BasicProperties.MessageId,
            ContentType = "application/json",
            Persistent = true,
            Headers = new Dictionary<string, object?> { [AttemptHeader] = attempt + 1 }
        };
        await channel.BasicPublishAsync("", queue, mandatory: true, properties, delivery.Body, cancellationToken);
        await channel.BasicAckAsync(delivery.DeliveryTag, multiple: false, cancellationToken);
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
