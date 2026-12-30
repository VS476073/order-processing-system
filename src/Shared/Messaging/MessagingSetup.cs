using Azure.Messaging.ServiceBus;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace Shared.Messaging;

public static class MessagingSetup
{
    /// <summary>Registers the Service Bus client and the outbox publisher for this service's database.</summary>
    public static void AddMessaging<TDbContext>(this IHostApplicationBuilder builder)
        where TDbContext : DbContext
    {
        var connectionString = builder.Configuration.GetConnectionString("ServiceBus")
            ?? throw new InvalidOperationException("The ServiceBus connection string is missing.");

        builder.Services.AddSingleton(_ => new ServiceBusClient(connectionString));
        builder.Services.AddHostedService<OutboxPublisher<TDbContext>>();
    }

    /// <summary>Starts reading a queue and sends each message to the given handler.</summary>
    public static void AddQueueConsumer<TMessage, THandler>(this IServiceCollection services, string queue)
        where THandler : class, IMessageHandler<TMessage>
    {
        services.AddScoped<IMessageHandler<TMessage>, THandler>();
        services.AddHostedService(provider =>
            ActivatorUtilities.CreateInstance<QueueConsumer<TMessage>>(provider, queue));
    }
}
