using RabbitMQ.Client;

namespace Shared.Messaging;

/// <summary>One shared connection to RabbitMQ, opened on first use and reopened if it is lost.</summary>
public sealed class RabbitMqConnection(string url) : IAsyncDisposable
{
    // Reconnecting is done here and in the background loops, so the library's own recovery is off.
    private readonly ConnectionFactory _factory = new() { Uri = new Uri(url), AutomaticRecoveryEnabled = false };
    private readonly SemaphoreSlim _lock = new(1, 1);
    private IConnection? _connection;

    public async Task<IChannel> OpenChannelAsync(CreateChannelOptions? options, CancellationToken cancellationToken)
    {
        await _lock.WaitAsync(cancellationToken);
        try
        {
            if (_connection is not { IsOpen: true })
            {
                if (_connection is not null)
                {
                    await _connection.DisposeAsync();
                    _connection = null;
                }

                _connection = await _factory.CreateConnectionAsync(cancellationToken);
            }

            return await _connection.CreateChannelAsync(options, cancellationToken);
        }
        finally
        {
            _lock.Release();
        }
    }

    public async ValueTask DisposeAsync()
    {
        if (_connection is not null)
        {
            await _connection.DisposeAsync();
        }
    }
}

public static class QueueSetup
{
    private const int RetryDelayMilliseconds = 2000;

    public static string DeadLetterQueue(string queue) => $"{queue}.dead";
    public static string RetryQueue(string queue) => $"{queue}.retry";

    /// <summary>
    /// Creates a queue with its retry and dead-letter queues. Creating a queue that already exists
    /// does nothing, so both the sender and the reader can call this.
    /// </summary>
    public static async Task DeclareQueueAsync(this IChannel channel, string queue, CancellationToken cancellationToken)
    {
        await channel.QueueDeclareAsync(DeadLetterQueue(queue), durable: true, exclusive: false,
            autoDelete: false, cancellationToken: cancellationToken);

        // A message that is rejected on the main queue is moved to the dead-letter queue.
        await channel.QueueDeclareAsync(queue, durable: true, exclusive: false, autoDelete: false,
            arguments: new Dictionary<string, object?>
            {
                ["x-dead-letter-exchange"] = "",
                ["x-dead-letter-routing-key"] = DeadLetterQueue(queue)
            },
            cancellationToken: cancellationToken);

        // Nobody reads the retry queue. A message expires there and RabbitMQ moves it back
        // to the main queue, which gives a wait between attempts without blocking the reader.
        await channel.QueueDeclareAsync(RetryQueue(queue), durable: true, exclusive: false, autoDelete: false,
            arguments: new Dictionary<string, object?>
            {
                ["x-message-ttl"] = RetryDelayMilliseconds,
                ["x-dead-letter-exchange"] = "",
                ["x-dead-letter-routing-key"] = queue
            },
            cancellationToken: cancellationToken);
    }
}
