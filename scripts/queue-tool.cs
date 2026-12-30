#:package Azure.Messaging.ServiceBus@7.21.0
#:property PublishAot=false
// A small tool for trying out failures by hand. Run it from the repository folder:
//   dotnet run scripts/queue-tool.cs send <queue> <message id> <json body> [times]
//   dotnet run scripts/queue-tool.cs dead-letters <queue>
using Azure.Messaging.ServiceBus;

const string ConnectionString =
    "Endpoint=sb://localhost;SharedAccessKeyName=RootManageSharedAccessKey;SharedAccessKey=SAS_KEY_VALUE;UseDevelopmentEmulator=true;";

await using var client = new ServiceBusClient(ConnectionString);

switch (args)
{
    case ["send", var queue, var messageId, var body, .. var rest]:
        var times = rest.Length > 0 ? int.Parse(rest[0]) : 1;
        await using (var sender = client.CreateSender(queue))
        {
            for (var i = 0; i < times; i++)
            {
                await sender.SendMessageAsync(new ServiceBusMessage(body) { MessageId = messageId });
            }
        }
        Console.WriteLine($"Sent message {messageId} to {queue}, {times} time(s)");
        break;

    case ["dead-letters", var queue]:
        await using (var receiver = client.CreateReceiver(queue,
            new ServiceBusReceiverOptions { SubQueue = SubQueue.DeadLetter }))
        {
            var messages = await receiver.PeekMessagesAsync(maxMessages: 50);
            Console.WriteLine($"{messages.Count} message(s) in the dead-letter queue of {queue}");
            foreach (var message in messages)
            {
                Console.WriteLine($"- {message.MessageId}: {message.DeadLetterReason}, attempts {message.DeliveryCount}, body {message.Body}");
            }
        }
        break;

    default:
        Console.WriteLine("Usage: send <queue> <message id> <json body> [times] | dead-letters <queue>");
        break;
}
