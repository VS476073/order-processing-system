using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Shared.Contracts;

namespace Shared.Messaging;

public static class MessagingSetup
{
    /// <summary>Registers the RabbitMQ connection and the outbox publisher, which uses this service's database.</summary>
    public static void AddMessaging<TDbContext>(this IHostApplicationBuilder builder)
        where TDbContext : DbContext
    {
        var url = builder.Configuration["CLOUDAMQP_URL"]
            ?? throw new InvalidOperationException("CLOUDAMQP_URL, the RabbitMQ address, is missing.");

        builder.Services.AddSingleton(_ => new RabbitMqConnection(url));
        builder.Services.AddScoped<DbContext>(provider => provider.GetRequiredService<TDbContext>());
        builder.Services.AddHostedService<OutboxPublisher>();
    }

    /// <summary>Starts reading a queue and sends each message to the given handler.</summary>
    public static void AddQueueConsumer<TMessage, THandler>(this IServiceCollection services, string queue)
        where TMessage : IOrderMessage
        where THandler : class, IMessageHandler<TMessage>
    {
        services.AddScoped<IMessageHandler<TMessage>, THandler>();
        services.AddScoped<MessageProcessor<TMessage>>();
        services.AddHostedService(provider =>
            ActivatorUtilities.CreateInstance<QueueConsumer<TMessage>>(provider, queue));
    }
}
