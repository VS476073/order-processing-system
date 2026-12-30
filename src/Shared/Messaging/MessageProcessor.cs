using Microsoft.EntityFrameworkCore;

namespace Shared.Messaging;

/// <summary>Handles one type of message. A new instance is created for each attempt.</summary>
public interface IMessageHandler<in TMessage>
{
    /// <summary>Does the work on the service's database. MessageProcessor saves and commits it.</summary>
    Task HandleAsync(TMessage message, int attempt, CancellationToken cancellationToken);

    /// <summary>Runs after the commit, to tell browsers about the change.</summary>
    Task AfterCommitAsync(TMessage message, CancellationToken cancellationToken) => Task.CompletedTask;

    /// <summary>Runs when every attempt failed, so the other service does not wait forever.</summary>
    Task GiveUpAsync(TMessage message, CancellationToken cancellationToken) => Task.CompletedTask;
}

/// <summary>
/// Makes every handler safe to run twice (idempotent). The handler's changes and the message id
/// are saved in one transaction, so either both are stored or neither is.
/// </summary>
public class MessageProcessor<TMessage>(DbContext db, IMessageHandler<TMessage> handler)
{
    public async Task<AttemptOutcome> ProcessAsync(
        string messageId, TMessage message, int attempt, CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);

        if (await db.Set<ProcessedMessage>().AnyAsync(m => m.MessageId == messageId, cancellationToken))
        {
            return AttemptOutcome.Duplicate;
        }

        await handler.HandleAsync(message, attempt, cancellationToken);

        // If the same message is being handled twice at the same moment, the second save fails
        // on the primary key and its whole transaction is rolled back.
        db.Add(new ProcessedMessage { MessageId = messageId });
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        await handler.AfterCommitAsync(message, cancellationToken);
        return AttemptOutcome.Handled;
    }

    public async Task GiveUpAsync(TMessage message, CancellationToken cancellationToken)
    {
        await handler.GiveUpAsync(message, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
    }
}
