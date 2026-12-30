using System.Text.Json;
using Microsoft.EntityFrameworkCore;

namespace Shared.Messaging;

/// <summary>A message waiting to be sent. Saved in the same transaction as the business data.</summary>
public class OutboxMessage
{
    /// <summary>Also used as the Service Bus MessageId, so a resend carries the same id.</summary>
    public Guid Id { get; init; } = Guid.NewGuid();
    public required string Queue { get; init; }
    public required string Body { get; init; }
    public DateTime CreatedAt { get; init; } = DateTime.UtcNow;
    public DateTime? SentAt { get; set; }

    public static OutboxMessage Create<T>(string queue, T message) =>
        new() { Queue = queue, Body = JsonSerializer.Serialize(message) };
}

/// <summary>The id of a message this service has already handled.</summary>
public class ProcessedMessage
{
    public required string MessageId { get; init; }
    public DateTime ProcessedAt { get; init; } = DateTime.UtcNow;
}

public static class MessagingTables
{
    /// <summary>Adds the outbox and processed-message tables to a service's own database.</summary>
    public static void AddMessagingTables(this ModelBuilder model)
    {
        model.Entity<OutboxMessage>(entity =>
        {
            entity.ToTable("OutboxMessages");
            entity.HasKey(m => m.Id);
            // The publisher only ever looks for unsent rows, so index just those.
            entity.HasIndex(m => m.CreatedAt).HasFilter("\"SentAt\" IS NULL");
        });

        model.Entity<ProcessedMessage>(entity =>
        {
            entity.ToTable("ProcessedMessages");
            // The primary key is what stops the same message being handled twice.
            entity.HasKey(m => m.MessageId);
        });
    }
}
