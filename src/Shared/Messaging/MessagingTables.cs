using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Shared.Contracts;

namespace Shared.Messaging;

/// <summary>A message waiting to be sent. Saved in the same transaction as the business data.</summary>
public class OutboxMessage
{
    /// <summary>Also used as the RabbitMQ message id, so a resend carries the same id.</summary>
    public Guid Id { get; init; } = Guid.NewGuid();
    public required Guid OrderId { get; init; }
    public required string Queue { get; init; }
    public required string Body { get; init; }
    /// <summary>Normally 1. The live system page can ask for 2, to show that a duplicate does no harm.</summary>
    public int Copies { get; init; } = 1;
    public DateTime CreatedAt { get; init; } = DateTime.UtcNow;
    public DateTime? SentAt { get; set; }

    public static OutboxMessage Create<T>(string queue, T message, int copies = 1) where T : IOrderMessage =>
        new() { OrderId = message.OrderId, Queue = queue, Body = JsonSerializer.Serialize(message), Copies = copies };
}

/// <summary>The id of a message this service has already handled.</summary>
public class ProcessedMessage
{
    public required string MessageId { get; init; }
    public DateTime ProcessedAt { get; init; } = DateTime.UtcNow;
}

public enum AttemptOutcome
{
    Handled,
    Duplicate,
    Failed,
    DeadLettered
}

/// <summary>One try to handle a message. Only used to show what happened, never to decide anything.</summary>
public class MessageAttempt
{
    public long Id { get; init; }
    public required string MessageId { get; init; }
    public required Guid OrderId { get; init; }
    public required string Queue { get; init; }
    public required int Attempt { get; init; }
    public required AttemptOutcome Outcome { get; init; }
    public string? Error { get; init; }
    public required DateTime StartedAt { get; init; }
    public DateTime FinishedAt { get; init; } = DateTime.UtcNow;
}

public static class MessagingTables
{
    /// <summary>Adds the messaging tables to a service's own database.</summary>
    public static void AddMessagingTables(this ModelBuilder model)
    {
        model.Entity<OutboxMessage>(entity =>
        {
            entity.ToTable("OutboxMessages");
            entity.HasKey(m => m.Id);
            // The publisher only ever looks for unsent rows, so index just those.
            entity.HasIndex(m => m.CreatedAt).HasFilter("\"SentAt\" IS NULL");
            entity.HasIndex(m => m.OrderId);
            entity.Property(m => m.Copies).HasDefaultValue(1);
        });

        model.Entity<ProcessedMessage>(entity =>
        {
            entity.ToTable("ProcessedMessages");
            // The primary key is what stops the same message being handled twice.
            entity.HasKey(m => m.MessageId);
        });

        model.Entity<MessageAttempt>(entity =>
        {
            entity.ToTable("MessageAttempts");
            entity.Property(a => a.Outcome).HasConversion<string>().HasMaxLength(20);
            entity.Property(a => a.Error).HasMaxLength(300);
            entity.HasIndex(a => a.OrderId);
        });
    }
}
