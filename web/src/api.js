// Empty on your own machine, where the page and the services share one address.
// On Vercel these are set to the public addresses of the two services.
export const ORDER_API = import.meta.env.VITE_ORDER_API_URL ?? '';
const STOCK_API = import.meta.env.VITE_STOCK_API_URL ?? '';

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json();
}

export const getOrders = () => getJson(`${ORDER_API}/api/orders`);
export const getProducts = () => getJson(`${STOCK_API}/api/products`);

export async function createOrder(order) {
  const response = await fetch(`${ORDER_API}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order),
  });
  if (response.status === 400) {
    const problem = await response.json();
    throw new Error(Object.values(problem.errors ?? {}).flat().join(' ') || 'The order is not valid.');
  }
  if (!response.ok) throw new Error(`The order was not saved (${response.status}).`);
}
