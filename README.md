# Order processing system

A small real-time order system. You place an order, a separate service checks the stock, and the page shows the result live.

It is built to show what happens when things go wrong between services: duplicate messages, bad messages, and a message broker that is down.

![Orders page with confirmed and rejected orders](docs/screenshot.png)

## How it works

```mermaid
flowchart LR
    Web[React page] -- place order --> Api[Order API]
    Api -- order-placed --> Q1[[Service Bus]]
    Q1 --> Stock[Stock service]
    Stock -- stock-result --> Q2[[Service Bus]]
    Q2 --> Api
    Api -- live status, SignalR --> Web
    Api --- OrdersDb[(orders database)]
    Stock --- StockDb[(stock database)]
```

1. The Order API saves the order as **Pending** and answers straight away.
2. The Stock service reads the message and reserves stock, or finds there is not enough.
3. The Order API reads the result and marks the order **Confirmed** or **Rejected**.
4. SignalR tells every open browser.

| Problem | How it is handled | Code |
| --- | --- | --- |
| The API crashes after saving an order but before sending its message | The message is saved in the same transaction (transactional outbox) and sent afterwards | [OutboxPublisher.cs](src/Shared/Messaging/OutboxPublisher.cs) |
| Service Bus is down | Orders are still accepted, and messages are sent when it is back | [OutboxPublisher.cs](src/Shared/Messaging/OutboxPublisher.cs) |
| The same message arrives twice | Handled message ids are stored, so the second copy is skipped | [OrderPlacedHandler.cs](src/StockService/Stock/OrderPlacedHandler.cs) |
| A message keeps failing | After 5 attempts it moves to the dead-letter queue | [QueueConsumer.cs](src/Shared/Messaging/QueueConsumer.cs) |
| Two orders want the last item | Stock is checked and reduced in one SQL statement | [OrderPlacedHandler.cs](src/StockService/Stock/OrderPlacedHandler.cs) |

**Built with:** .NET 10, Entity Framework Core, PostgreSQL, Azure Service Bus (local emulator), SignalR, React, Docker, xUnit, Testcontainers and GitHub Actions.

## Run it

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/), with about 4 GB of memory free.

```bash
docker compose up --build
```

Open <http://localhost:8080>. The first start downloads several images, so it takes a few minutes. Connection warnings in the first 30 seconds are normal while Service Bus starts.

Starting it accepts Microsoft's licence terms for the [Service Bus emulator](https://github.com/Azure/azure-service-bus-emulator-installer/blob/main/EMULATOR_EULA.txt) and SQL Server, which the emulator needs.

To stop it, press Ctrl+C. To also delete the data, run `docker compose down -v`.

## Work on the code

You also need the [.NET 10 SDK](https://dotnet.microsoft.com/download) and [Node.js 22](https://nodejs.org). Run each block in its own terminal:

```bash
docker compose up postgres servicebus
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

The page can run on Vercel, with the services on Render, the databases on Neon and the queues on Azure. See [docs/DEPLOY.md](docs/DEPLOY.md).

## Tests

```bash
dotnet test
```

The tests run against a real PostgreSQL container, so Docker must be running. `scripts/smoke-test.sh` checks the whole running system. GitHub Actions runs both on every push.

## API

| Request | What it does |
| --- | --- |
| `POST /api/orders` | Places an order: `{"customerName": "Asha", "productId": "mouse", "quantity": 1}` |
| `GET /api/orders` | Lists the latest 50 orders |
| `GET /api/orders/{id}` | Gets one order |
| `GET /api/products` | Lists products and the stock left |

## Folders

```
src/OrderApi       Orders, live updates
src/StockService   Products, stock reservation
src/Shared         Message types, outbox, queue reader
web                React page
tests              Automated tests
infra              Service Bus queue settings
docs               Study guide, deployment steps
```

New to the code? Start with the [study guide](docs/STUDY-GUIDE.md).

## Known limits

- There is no login, so everyone sees all orders.
- Retries happen at once, with no wait between attempts.
- Each service should run as one copy. With several copies, the outbox can send a message twice. That is safe, because duplicates are skipped, but wasteful. Live updates would also need a SignalR backplane.
- Old rows in the outbox and processed-message tables are never deleted.
