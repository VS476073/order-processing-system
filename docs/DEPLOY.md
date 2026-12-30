# Put it online

Everything runs on free plans. No card is needed for CloudAMQP.

| Part | Where |
| --- | --- |
| React page, Order API and Stock service | [Vercel](https://vercel.com/docs/services), as three services in one project ([vercel.json](../vercel.json)) |
| Two PostgreSQL databases | [Neon](https://vercel.com/marketplace/neon), added from inside Vercel |
| Queues | [CloudAMQP](https://www.cloudamqp.com/plans.html), plan Little Lemur (RabbitMQ) |

Vercel's support for containers and for several services in one project is in beta.

## Steps

1. **Project:** in Vercel, import this repository. Keep the root directory as it is.
2. **Database:** in the project, open **Storage**, add **Neon** on its free plan and connect it to the project. This sets `DATABASE_URL_UNPOOLED`. The services create their own databases and tables when they start.
3. **Queue:** create a CloudAMQP instance. In the Vercel project, open **Settings > Environment Variables** and add its AMQP URL as `CLOUDAMQP_URL`. Mark it as sensitive.
4. **Port:** add `PORT` with the value `8080`, the port that the .NET containers listen on.
5. **Redeploy**, because settings only apply to new deployments.

Never commit the database or queue address. Both contain a password.

To check it, place an order. It should go from Pending to Confirmed without a refresh.

## How it behaves on the free plan

- **Sleep:** a service stops after about 5 minutes without visitors, so the first visit is slow.
- **Messages move while the page is open.** Each service reads its queue only while it runs, and the page's live connections keep both running. An order sent with the page closed waits as Pending until somebody opens the page. For work that must run all the time, use an always-on host or a Vercel [Daemon](https://vercel.com/docs/daemons).
- **Reconnects:** Vercel closes a live connection after 5 minutes at most. The page connects again by itself.
- **Limits:** when the free monthly allowance is used up, Vercel pauses the services.

There is no login, so anyone with the link can place orders and see all of them. Do not enter real names.
