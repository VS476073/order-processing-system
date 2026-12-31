using System.Collections.Concurrent;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Shared.Messaging;
using Testcontainers.RabbitMq;

namespace OrderProcessing.Tests;

/// <summary>Runs against a real RabbitMQ in a container, because the exchange does the work here.</summary>
public class LiveUpdatesTests : IAsyncLifetime
{
    private readonly RabbitMqContainer _rabbitMq =
        new RabbitMqBuilder("rabbitmq:4-management-alpine").Build();

    private class TestHub : Hub;

    [Fact]
    public async Task Every_copy_of_a_service_hears_about_a_change()
    {
        var url = _rabbitMq.GetConnectionString();
        var told = new ConcurrentBag<string>();
        await using var first = await StartCopyAsync(url, "first", told);
        await using var second = await StartCopyAsync(url, "second", told);

        // Both copies need a moment to bind their queues, so the change is sent until both heard one.
        var sender = first.GetRequiredService<ILiveUpdates<string>>();
        for (var i = 0; i < 50 && told.Distinct().Count() < 2; i++)
        {
            await sender.SendAsync("changed", CancellationToken.None);
            await Task.Delay(100);
        }

        Assert.Equal(["first", "second"], told.Distinct().Order());
    }

    public Task InitializeAsync() => _rabbitMq.StartAsync();

    public Task DisposeAsync() => _rabbitMq.DisposeAsync().AsTask();

    private static async Task<ServiceProvider> StartCopyAsync(string url, string name, ConcurrentBag<string> told)
    {
        var services = new ServiceCollection().AddLogging();
        services.AddSignalR();
        services.AddSingleton(new RabbitMqConnection(url));
        services.AddLiveUpdates<TestHub, string>("test-live-updates", (_, _, _) =>
        {
            told.Add(name);
            return Task.CompletedTask;
        });
        var provider = services.BuildServiceProvider();
        await provider.GetRequiredService<IHostedService>().StartAsync(CancellationToken.None);
        return provider;
    }
}
