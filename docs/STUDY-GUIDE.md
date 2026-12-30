# Study guide

Read the code in this order, break it on purpose, then change it. You know the project when you can explain each part without looking.

## 1. Follow one order through the code

| Step | File | What to notice |
| --- | --- | --- |
| 1 | `web/src/OrderForm.jsx` | The form sends the order, then reloads the list |
| 2 | `src/OrderApi/Orders/OrderEndpoints.cs` | `CreateAsync` saves the order and its message with one `SaveChangesAsync` |
| 3 | `src/Shared/Messaging/OutboxPublisher.cs` | A background loop sends unsent messages |
| 4 | `src/Shared/Messaging/QueueConsumer.cs` | Handled, tried again or dead-lettered: every message ends in one of these |
| 5 | `src/StockService/Stock/OrderPlacedHandler.cs` | One transaction covers the stock, the message id and the reply |
| 6 | `src/OrderApi/Orders/StockResultHandler.cs` | The status is saved first, then sent to browsers |
| 7 | `web/src/useLiveOrders.js` | The page reloads after a reconnect, because missed events are lost |

## 2. The ideas behind it

**Eventual consistency.** The order is saved before the stock is checked, so it starts as Pending. The two services agree a moment later. The gain is that orders still work when the Stock service is down.

**Transactional outbox.** Saving to a database and sending to a queue are two separate actions, and a crash can happen between them. The order would exist but nobody would hear about it. Saving the message in the same database transaction removes that gap.

**At-least-once delivery.** RabbitMQ may deliver a message more than once, and so may the outbox. Nothing here tries to stop duplicates being sent. The reader makes them harmless instead.

**Idempotency.** Handling a message twice has the same effect as handling it once. Here, each service stores the ids it has handled. The id is saved in the same transaction as the work, so one cannot be saved without the other.

**Dead-letter queue.** A message that can never succeed would block or loop forever. After 5 attempts it is moved aside for a person to look at.

**Publisher confirms and acknowledgements.** The sender waits until RabbitMQ says it stored the message. The reader tells RabbitMQ when a message was handled, and until then RabbitMQ keeps it. Without both, a crash could lose a message.

**Race condition.** If two orders read "1 left" at the same time, both could take it. `UPDATE ... WHERE Available >= quantity` checks and subtracts in one step, so only one succeeds.

## 3. Break it on purpose

Start everything with `docker compose up --build -d` and open <http://localhost:8080>. The `queue-tool.cs` commands need the .NET 10 SDK. They are written for Bash or Git Bash, because PowerShell can treat the quotes differently.

**Stop RabbitMQ.** Place an order while it is off. It stays Pending. Start it again, and the order is confirmed within about half a minute.

```bash
docker compose stop rabbitmq
docker compose start rabbitmq
```

**Send the same message three times.** Keyboard stock goes down by 2, not 6. The page shows it live.

```bash
dotnet run scripts/queue-tool.cs send order-placed dup-1 '{"OrderId":"11111111-1111-1111-1111-111111111111","ProductId":"keyboard","Quantity":2}' 3
```

**See a message fail 5 times.** That order id does not exist in the Order API, so the reply fails every time and ends up here:

```bash
dotnet run scripts/queue-tool.cs dead-letters stock-result
```

**Send a message that is not JSON.** It is dead-lettered at once, because a retry cannot fix it.

```bash
dotnet run scripts/queue-tool.cs send order-placed bad-1 'not json'
dotnet run scripts/queue-tool.cs dead-letters order-placed
```

**Break a test.** In `OrderPlacedHandler.cs`, remove `&& p.Available >= message.Quantity` and run `dotnet test`. See which tests fail and why, then put it back.

## 4. Change it yourself

Write these without help first. They go from easy to hard.

1. Add a fourth product. You need a new migration: `dotnet tool restore`, then `dotnet ef migrations add AddProduct --project src/StockService`.
2. Show the number of Pending, Confirmed and Rejected orders above the list.
3. Add a filter by status to `GET /api/orders`, with a test.
4. Delete outbox rows that were sent more than 7 days ago.
5. Let a customer cancel a Confirmed order and return its stock. You need a new message type, a new queue name and a new handler.
6. Add login with JWT, so customers see only their own orders.

## 5. Interview questions

Answer out loud first, then open the answer.

<details><summary>Why not call the Stock service directly over HTTP?</summary>

Then an order would fail whenever the Stock service is down or slow. With a queue the order is accepted and the stock is checked later. The cost is that the customer does not get the final answer at once.
</details>

<details><summary>Why have an outbox when RabbitMQ is already reliable?</summary>

RabbitMQ is reliable once it has the message. The outbox covers the moment before that, when the order is saved but the message is not sent yet.
</details>

<details><summary>Can the outbox send a message twice?</summary>

Yes. If the service crashes after sending but before saving `SentAt`, it sends again after a restart. The message id is the same, so the reader skips it.
</details>

<details><summary>What if the same message is handled twice at the same moment?</summary>

Both may pass the "already handled" check. Both then insert the same id, and the primary key lets only one succeed. The other transaction is rolled back, including its stock change.
</details>

<details><summary>Why does each service have its own database?</summary>

So each one can change its tables without breaking the other. They share only the message format.
</details>

<details><summary>Why do the tests use real PostgreSQL and not an in-memory database?</summary>

The overselling and duplicate protection depend on how a real database handles transactions and locks. An in-memory database would not prove that they work.
</details>

<details><summary>What would you change for production?</summary>

Add login, tracing across services, alerts on the dead-letter queue, a wait between retries, and migrations as a separate deployment step. Run RabbitMQ as a cluster, so one broken server does not stop the orders.
</details>
