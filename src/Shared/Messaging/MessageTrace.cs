using Microsoft.EntityFrameworkCore;

namespace Shared.Messaging;

public record SentMessage(string MessageId, string Queue, DateTime QueuedAt, DateTime? SentAt);

public record ReceivedAttempt(
    string MessageId, string Queue, int Attempt, string Outcome, string? Error, DateTime StartedAt, DateTime FinishedAt);

/// <summary>What one service sent and received for an order. The web page joins both services' parts.</summary>
public record MessageTrace(List<SentMessage> Sent, List<ReceivedAttempt> Received)
{
    public static async Task<MessageTrace> LoadAsync(DbContext db, Guid orderId, CancellationToken cancellationToken) => new(
        await db.Set<OutboxMessage>().AsNoTracking()
            .Where(m => m.OrderId == orderId)
            .OrderBy(m => m.CreatedAt)
            .Select(m => new SentMessage(m.Id.ToString(), m.Queue, m.CreatedAt, m.SentAt))
            .ToListAsync(cancellationToken),
        await db.Set<MessageAttempt>().AsNoTracking()
            .Where(a => a.OrderId == orderId)
            .OrderBy(a => a.Id)
            .Select(a => new ReceivedAttempt(
                a.MessageId, a.Queue, a.Attempt, a.Outcome.ToString(), a.Error, a.StartedAt, a.FinishedAt))
            .ToListAsync(cancellationToken));
}
