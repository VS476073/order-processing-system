# Put it online

The React page runs on Vercel. Vercel is not used for the rest, because the two services must keep running to read messages from the queue.

| Part | Where | Cost |
| --- | --- | --- |
| React page | [Vercel](https://vercel.com) | Free plan |
| Order API and Stock service | [Render](https://render.com/docs/free) | Free plan. A service sleeps after 15 minutes without visitors and takes about a minute to wake |
| Two PostgreSQL databases | [Neon](https://neon.com/pricing) | Free plan |
| Two queues | [Azure Service Bus](https://azure.microsoft.com/pricing/details/service-bus/), Basic tier | Pay per use, very little for a demo. Azure asks for a card |

Do the steps in this order, because each one needs a value from the one before. Never commit a connection string. Put it only in the hosting site's settings.

## 1. Databases on Neon

Create a project in the Singapore region, then two databases in it: `orders` and `stock`. For each one, write the connection string like this:

```
Host=<host>;Database=orders;Username=<user>;Password=<password>;SSL Mode=VerifyFull;Channel Binding=Require
```

Neon shows a `postgresql://` address. The .NET driver does not accept that form, so copy the parts out of it. The services create their own tables when they start.

## 2. Queues on Azure

Open [Azure Cloud Shell](https://shell.azure.com), choose Bash, and paste this. Change `NAMESPACE` first, because the name must be unique across all of Azure.

```bash
NAMESPACE=orders-demo-change-me
GROUP=order-processing

az provider register --namespace Microsoft.ServiceBus --wait
az group create --name $GROUP --location southeastasia
az servicebus namespace create --resource-group $GROUP --name $NAMESPACE --location southeastasia --sku Basic
for QUEUE in order-placed stock-result; do
  az servicebus queue create --resource-group $GROUP --namespace-name $NAMESPACE --name $QUEUE --max-delivery-count 5
done

# A key that can send and read messages, but not change the namespace.
az servicebus namespace authorization-rule create --resource-group $GROUP --namespace-name $NAMESPACE --name services --rights Send Listen
az servicebus namespace authorization-rule keys list --resource-group $GROUP --namespace-name $NAMESPACE --name services --query primaryConnectionString --output tsv
```

The last line prints the Service Bus connection string. Set a small [budget alert](https://learn.microsoft.com/azure/cost-management-billing/costs/tutorial-acm-create-budgets) too.

## 3. Services on Render

Choose **New > Blueprint** and pick this repository. Render reads [render.yaml](../render.yaml) and asks for:

| Setting | Value |
| --- | --- |
| `ConnectionStrings__Database` | The `orders` string for the Order API, the `stock` string for the Stock service |
| `ConnectionStrings__ServiceBus` | The Service Bus string, the same for both |
| `Cors__AllowedOrigin` | The Vercel address, such as `https://your-project.vercel.app`. If you do not have it yet, put `https://example.com` and change it after step 4 |

Open `/health` on both services. Each should say `Healthy`.

## 4. Page on Vercel

Import this repository, set **Root Directory** to `web`, and add two environment variables:

| Setting | Value |
| --- | --- |
| `VITE_ORDER_API_URL` | The Order API address on Render, with no `/` at the end |
| `VITE_STOCK_API_URL` | The Stock service address on Render, with no `/` at the end |

They are built into the page, so redeploy after changing them. Then set `Cors__AllowedOrigin` on both Render services to the final Vercel address.

## 5. Check it

Place an order. It should go from Pending to Confirmed without a refresh.

| Problem | Likely cause |
| --- | --- |
| The browser console shows a CORS error | `Cors__AllowedOrigin` is not exactly the address in the address bar |
| Orders stay Pending | The Stock service is asleep, or a Service Bus string is wrong. Check the Render logs |
| The first load takes a minute | Normal on the free plan |

There is no login, so anyone with the link can place orders and see all of them. Do not enter real names.
