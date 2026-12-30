using System.Text.Json;
using Azure.Messaging.ServiceBus;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Shared.Messaging;

/// <summary>Handles one type of message. A new instance is created for each message.</summary>
public interface IMessageHandler<in TMessage>
{
    Task HandleAsync(string messageId, TMessage message, CancellationToken cancellationToken);
}

/// <summary>
/// Reads messages from a queue and passes each one to its handler.
/// Success completes the message. An error puts it back on the queue, and after
/// MaxDeliveryCount attempts (see infra/servicebus/Config.json) Service Bus moves it
/// to the dead-letter queue.
/// </summary>
public class QueueConsumer<TMessage>(
    string queue,
    ServiceBusClient client,
    IServiceScopeFactory scopeFactory,
    ILogger<QueueConsumer<TMessage>> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await using var processor = client.CreateProcessor(queue, new ServiceBusProcessorOptions
        {
            AutoCompleteMessages = false,
            MaxConcurrentCalls = 4
        });

        processor.ProcessMessageAsync += OnMessageAsync;
        processor.ProcessErrorAsync += args =>
        {
            logger.LogWarning("Service Bus error on {Queue}: {Error}", queue, args.Exception.Message);
            return Task.CompletedTask;
        };

        await processor.StartProcessingAsync(stoppingToken);

        try
        {
            await Task.Delay(Timeout.Infinite, stoppingToken);
        }
        catch (OperationCanceledException)
        {
            // The app is shutting down: finish the messages in progress, then stop.
            await processor.StopProcessingAsync(CancellationToken.None);
        }
    }

    private async Task OnMessageAsync(ProcessMessageEventArgs args)
    {
        TMessage? message;
        try
        {
            message = JsonSerializer.Deserialize<TMessage>(args.Message.Body.ToString());
        }
        catch (JsonException)
        {
            message = default;
        }

        if (message is null)
        {
            // Retrying cannot fix a message that is not valid JSON, so skip the retries.
            logger.LogError("Message {MessageId} on {Queue} is not readable", args.Message.MessageId, queue);
            await args.DeadLetterMessageAsync(args.Message, "InvalidMessage", "The body could not be read.");
            return;
        }

        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            var handler = scope.ServiceProvider.GetRequiredService<IMessageHandler<TMessage>>();
            await handler.HandleAsync(args.Message.MessageId, message, args.CancellationToken);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Attempt {Attempt} failed for message {MessageId} on {Queue}",
                args.Message.DeliveryCount, args.Message.MessageId, queue);
            await args.AbandonMessageAsync(args.Message);
            return;
        }

        await args.CompleteMessageAsync(args.Message);
    }
}
