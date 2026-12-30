#:package RabbitMQ.Client@7.3.1
#:property PublishAot=false
// A small tool for trying out failures by hand. Run it from the repository folder:
//   dotnet run scripts/queue-tool.cs send <queue> <message id> <json body> [times]
//   dotnet run scripts/queue-tool.cs dead-letters <queue>
using System.Text;
using RabbitMQ.Client;

await using var connection = await new ConnectionFactory { Uri = new Uri("amqp://guest:guest@localhost") }
    .CreateConnectionAsync();
await using var channel = await connection.CreateChannelAsync();

switch (args)
{
    case ["send", var queue, var messageId, var body, .. var rest]:
        var times = rest.Length > 0 ? int.Parse(rest[0]) : 1;
        for (var i = 0; i < times; i++)
        {
            await channel.BasicPublishAsync("", queue, mandatory: false,
                new BasicProperties { MessageId = messageId }, Encoding.UTF8.GetBytes(body));
        }
        Console.WriteLine($"Sent message {messageId} to {queue}, {times} time(s)");
        break;

    case ["dead-letters", var queue]:
        // Messages are read but not acknowledged, so they return to the queue when this ends.
        var count = 0;
        while (await channel.BasicGetAsync($"{queue}.dead", autoAck: false) is { } message)
        {
            count++;
            var headers = message.BasicProperties.Headers;
            var attempts = headers is not null && headers.TryGetValue("x-attempt", out var value) ? value : 1;
            Console.WriteLine($"- {message.BasicProperties.MessageId}: attempts {attempts}, body {Encoding.UTF8.GetString(message.Body.Span)}");
        }
        Console.WriteLine($"{count} message(s) in the dead-letter queue of {queue}");
        break;

    default:
        Console.WriteLine("Usage: send <queue> <message id> <json body> [times] | dead-letters <queue>");
        break;
}
