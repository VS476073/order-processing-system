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
    public static string DeadLetterQueue(string queue) => $"{queue}.dead";

    /// <summary>
    /// Creates a queue and its dead-letter queue. Creating a queue that already exists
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
    }
}
