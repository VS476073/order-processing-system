# Deskmate: an online store built on messages

A store for desk products. You fill a cart, order, pay and follow the order to your door. Behind it, two .NET services work together only through RabbitMQ.

It is built to show what happens when things go wrong between services: crashes, duplicate messages, a message broker that is down, and two people who want the last item. The **Messages** page of the back office lets you cause these problems with test orders and see each step.

**[Open the shop](https://deskmate-store.vercel.app)**. The first visit can take up to a minute while the free servers wake up. Orders are simulated, so please use an example address.

The back office of the live shop is private. To try it, [run the project](#run-it) on your computer, which takes one command.

![The front page: a desk where every item can be bought](docs/screenshot.png)

## What it can do

- **Shop:** a desk where every item can be bought, by day and at night, search that forgives typing mistakes, filters that show how many products are behind each choice, live stock, saved products and a phone layout
- **Products:** a picture gallery, specifications, and reviews that only people who received the product can write
- **Orders:** two delivery options, a simulated payment that can succeed or be declined, a status timeline, cancelling with the stock given back, and an invoice to print
- **Courier:** paid orders ship and arrive by themselves within minutes, so every step can be watched
- **Messages:** in the back office, follow one message through the services, queues, retries and the dead-letter queue
- **Back office:** sales charts, orders to ship, prices and stock, separate from the shop and with its own sign-in. Only the super admin can open it: the shop has no link to it, and the server refuses every request from anybody else

![A message that crashed and goes to the retry queue](docs/live-system.png)

## How it works

```mermaid
flowchart LR
    Web[React page] -- order, pay, cancel --> Api[Order API]
    Api -- order-placed, order-cancelled --> Q1[[RabbitMQ]]
    Q1 --> Stock[Stock service]
    Stock -- stock-result --> Q2[[RabbitMQ]]
    Q2 --> Api
    Api -- live orders, SignalR --> Web
    Api --- OrdersDb[(orders database)]
    Stock -- live stock, SignalR --> Web
    Stock --- StockDb[(stock database)]
```

1. The Order API saves the order as **Pending** and answers straight away.
2. The Stock service reserves every item, or none, and answers with the prices.
3. The order becomes **AwaitingPayment**, or **Rejected** when something is sold out.
4. After the payment it is **Paid**. A courier job, or an admin who is faster, moves it to **Shipped** and **Delivered**.
5. A cancelled order, or one that is not paid within 15 minutes, gives its stock back.

| Problem | How it is handled | Code |
| --- | --- | --- |
| The API crashes after saving an order but before sending its message | The message is saved in the same transaction (transactional outbox) and sent afterwards | [OutboxPublisher.cs](src/Shared/Messaging/OutboxPublisher.cs) |
| RabbitMQ is down | Orders are still accepted, and messages are sent when it is back | [OutboxPublisher.cs](src/Shared/Messaging/OutboxPublisher.cs) |
| The same message arrives twice | Handled message ids are stored, so the second copy is skipped | [MessageProcessor.cs](src/Shared/Messaging/MessageProcessor.cs) |
| A service crashes while handling a message | The message waits 2 seconds in a retry queue. After 5 attempts it moves to the dead-letter queue and the order gets an answer | [QueueConsumer.cs](src/Shared/Messaging/QueueConsumer.cs) |
| Two orders want the last item | Stock is checked and reduced in one SQL statement | [OrderPlacedHandler.cs](src/StockService/Stock/OrderPlacedHandler.cs) |
| Somebody pays and cancels at the same moment | Each order row has a version, so only one change is saved | [OrderSteps.cs](src/OrderApi/Orders/OrderSteps.cs) |
| Somebody changes the price in the browser | The browser sends only product ids. Prices come from the Stock service | [OrderPlacedHandler.cs](src/StockService/Stock/OrderPlacedHandler.cs) |
| A service runs as two copies, and each browser is connected to only one | Changes go through a RabbitMQ fanout exchange, so every copy tells its own browsers | [LiveUpdates.cs](src/Shared/Messaging/LiveUpdates.cs) |
| The server is still waking up | The page shows its built-in catalogue at once, and live prices and stock follow | [queries.js](web/src/lib/queries.js) |

**Built with:** .NET 10, Entity Framework Core, PostgreSQL, RabbitMQ, SignalR, React, TanStack Query, Docker, xUnit, Testcontainers and GitHub Actions.

## Run it

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
docker compose up --build
```

Open <http://localhost:8080>. The first start downloads several images, so it takes a few minutes. A few connection warnings while RabbitMQ starts are normal.

You can look inside the queues at <http://localhost:15672> (login `guest` / `guest`).

The back office is at <http://localhost:8080/#/admin>. Sign in as `admin@example.com` with the password `local-admin`. This account exists only on your computer.

To stop it, press Ctrl+C. To also delete the data, run `docker compose down -v`.

## Work on the code

You also need the [.NET 10 SDK](https://dotnet.microsoft.com/download) and [Node.js 22](https://nodejs.org). Run each block in its own terminal:

```bash
docker compose up postgres rabbitmq
```
```bash
dotnet run --project src/OrderApi
```
```bash
dotnet run --project src/StockService
```
```bash
cd web
npm install
npm run dev
```

Open <http://localhost:5173>.

## Put it online

The page and both services run on Vercel, with PostgreSQL from Neon and RabbitMQ from CloudAMQP, all on free plans. See [docs/DEPLOY.md](docs/DEPLOY.md).

## Tests

```bash
dotnet test
```

The tests run against a real PostgreSQL and RabbitMQ containers, so Docker must be running. `scripts/smoke-test.sh` checks the whole running system. GitHub Actions runs both on every push. The **Live check** action opens the live shop in an iPhone browser and signs in.

## API

| Request | What it does |
| --- | --- |
| `POST /api/auth/guest`, `/register`, `/login`, `/logout` | Sets or clears the sign-in cookie. Requests with the header `X-Area: staff` use the separate cookie of the back office |
| `GET /api/products` | Lists products with price and stock |
| `POST /api/orders` | Places an order: `{"customerName": "Asha", "address": "1 Lake Road", "city": "Jaipur", "pinCode": "302001", "delivery": "Express", "items": [{"productId": "mouse", "quantity": 1}]}` |
| `GET /api/orders`, `GET /api/orders/{id}` | Your own orders |
| `POST /api/orders/{id}/pay` | Simulated payment: `{"approve": true}` or `false` |
| `POST /api/orders/{id}/cancel` | Cancels before shipping |
| `POST /api/admin/test-orders` | Sends a test order that fails on purpose: `{"scenario": "CrashTwice"}` |
| `GET /api/admin/orders/{id}/trace`, `GET /api/stock/trace/{id}` | The messages of one order, seen from each service |
| `GET /api/reviews`, `GET /api/reviews/{productId}` | Average stars, and the reviews of one product |
| `POST /api/reviews/{productId}` | Writes a review after delivery: `{"rating": 5, "text": "..."}` |
| `/api/admin/...`, `POST /api/products/...` | Sales, orders, prices and stock, for the super admin only |

## Folders

```
src/OrderApi       Orders, accounts, payments, sales numbers
src/StockService   Products, prices, stock reservation
src/Shared         Message types, outbox, queue reader, sign-in
web                React page
tools              Python scripts that build and render the product pictures in 3D
tests              Automated tests
docs               Study guide, deployment steps
```

New to the code? Start with the [study guide](docs/STUDY-GUIDE.md).

## Known limits

- The payment is only a button. A real one would use a payment provider and its webhooks.
- The products are not real. Their pictures are 3D renders made with [Blender](tools/product-pictures), and their specifications are examples.
- With several copies the outbox can send a message twice. That is safe, because duplicates are skipped, but wasteful.
- Old rows in the outbox and processed-message tables are never deleted.
- A lost password cannot be reset, because the store sends no email.

An [earlier version](https://github.com/VS476073/order-processing-system/tree/ed82a6e) used Azure Service Bus instead of RabbitMQ.
