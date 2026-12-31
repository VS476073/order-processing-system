# Study guide

Read the code in this order, break it on purpose, then change it. You know the project when you can explain each part without looking.

## 1. Follow one order through the code

Start the project on your computer (see the README), open the back office at <http://localhost:8080/#/admin>, sign in as `admin@example.com` with `local-admin`, choose **Messages** and then "Everything works", and keep it next to the code.

| Step | File | What to notice |
| --- | --- | --- |
| 1 | `web/src/pages/Checkout.jsx` | The browser sends product ids and quantities, never a price |
| 2 | `src/OrderApi/Orders/OrderEndpoints.cs` | The order and its message are saved with one `SaveChangesAsync` |
| 3 | `src/Shared/Messaging/OutboxPublisher.cs` | A background loop sends unsent messages |
| 4 | `src/Shared/Messaging/QueueConsumer.cs` | Handled, retried or dead-lettered: every message ends in one of these |
| 5 | `src/Shared/Messaging/MessageProcessor.cs` | One transaction covers the work and the message id |
| 6 | `src/StockService/Stock/OrderPlacedHandler.cs` | Every item is reserved, or none, and the price is decided here |
| 7 | `src/OrderApi/Orders/StockResultHandler.cs` | The status is saved first, then sent to the browser |
| 8 | `web/src/lib/live.js` | An event only says "something changed", and the page loads the new data |

Then read the parts around it: `Data/Order.cs` (which status may follow which), `Orders/OrderAutomation.cs` (unpaid orders and the courier), `Reviews/ReviewEndpoints.cs` (who may write a review), `Shared/Messaging/LiveUpdates.cs` (telling every copy), `Orders/OrderSteps.cs` (pay and cancel), `Shared/ShopAuth.cs` (sign-in, roles, and one cookie each for the shop and the back office), `Admin/TestOrders.cs` (orders that fail on purpose) and `Admin/AdminEndpoints.cs` (sales numbers).

## 2. The ideas behind it

**Eventual consistency.** The order is saved before the stock is checked, so it starts as Pending. The two services agree a moment later. The gain is that orders still work when the Stock service is down.

**Transactional outbox.** Saving to a database and sending to a queue are two separate actions, and a crash can happen between them. The order would exist but nobody would hear about it. Saving the message in the same database transaction removes that gap.

**At-least-once delivery.** RabbitMQ may deliver a message more than once, and so may the outbox. Nothing here tries to stop duplicates being sent. The reader makes them harmless instead.

**Idempotency.** Handling a message twice has the same effect as handling it once. Here, each service stores the ids it has handled. The id is saved in the same transaction as the work, so one cannot be saved without the other.

**Retry queue.** A crash is often short, so trying again at once does not help. A failed message waits 2 seconds in a queue that nobody reads. When its time is up, RabbitMQ moves it back.

**Dead-letter queue.** A message that can never succeed would loop forever. After 5 attempts it is moved aside for a person to look at, and the order is rejected so the customer is not left waiting.

**Compensation.** The two services have separate databases, so one transaction cannot cover both. When an order is cancelled, a new message tells the Stock service to put the items back. This is the idea behind a saga.

**Optimistic concurrency.** Pay and cancel can arrive together. PostgreSQL gives every row a version (`xmin`). The second save sees a different version than it read, and fails instead of overwriting the first.

**Login cookie.** After signing in, the browser holds a signed token (JWT) in a cookie that JavaScript cannot read. Each service checks the signature itself, so neither has to ask the other who you are.

**Publisher confirms and acknowledgements.** The sender waits until RabbitMQ says it stored the message. The reader tells RabbitMQ when a message was handled, and until then RabbitMQ keeps it. Without both, a crash could lose a message.

**Fanout exchange as a backplane.** A browser is connected to one copy of a service, but another copy may handle the change. Each copy has its own temporary queue on a fanout exchange, so RabbitMQ gives every copy the update. The work queues are the opposite: there, one message goes to one copy only.

**Race condition.** If two orders read "1 left" at the same time, both could take it. `UPDATE ... WHERE Available >= quantity` checks and subtracts in one step, so only one succeeds.

## 3. Break it on purpose

Start everything with `docker compose up --build -d` and open <http://localhost:8080>. The `queue-tool.cs` commands need the .NET 10 SDK. They are written for Bash or Git Bash, because PowerShell can treat the quotes differently.

**Stop RabbitMQ.** Place an order while it is off. It stays on "Checking stock". Start it again, and it is ready to pay within about half a minute.

```bash
docker compose stop rabbitmq
docker compose start rabbitmq
```

**Use the Messages page.** Try all four tests and explain each step in your own words before you read the text under it.

**Send the same message three times.** Keyboard stock goes down by 2, not 6. The page shows it live.

```bash
dotnet run scripts/queue-tool.cs send order-placed dup-1 '{"OrderId":"11111111-1111-1111-1111-111111111111","Items":[{"ProductId":"keyboard","Quantity":2}]}' 3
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

**Break a test.** In `OrderPlacedHandler.cs`, remove `&& p.Available >= item.Quantity` and run `dotnet test`. See which tests fail and why, then put it back.

## 4. Change it yourself

Write these without help first. They go from easy to hard.

1. Add a category called "Lighting" and move the lamp into it. The product data needs a migration: `dotnet tool restore`, then `dotnet ef migrations add Lighting --project src/StockService`.
2. Show the number of orders for each status in the back office.
3. Let a buyer add a short note to an order, and show it to the admin. Add a test.
4. Delete outbox rows that were sent more than 7 days ago.
5. Make the wait between retries longer each time: 2, 4, 8, then 16 seconds.
6. Let buyers mark a review as helpful, once for each person. The unique index on reviews in `OrdersDbContext.cs` shows how to stop a double click.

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

<details><summary>What happens if payment and cancel arrive at the same moment?</summary>

Both read the order, but only the first save succeeds. The second fails on the row version, and the buyer is told that the order has changed.
</details>

<details><summary>Why is the token in a cookie and not in localStorage?</summary>

JavaScript can read localStorage, so one injected script could steal the token. An HttpOnly cookie cannot be read by scripts, and SameSite=Strict stops other websites from using it.
</details>

<details><summary>Why does the React app use TanStack Query?</summary>

Data from the server is kept in one shared cache. A live event marks it as outdated, and every screen that shows it refreshes. There is no copy to keep in step by hand.
</details>

<details><summary>What would you change for production?</summary>

Use a real payment provider, add tracing and alerts on the dead-letter queue, and run migrations as a separate deployment step. Run RabbitMQ as a cluster, so one broken server does not stop the orders.
</details>
