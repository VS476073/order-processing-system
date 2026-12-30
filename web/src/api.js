async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json();
}

export const getOrders = () => getJson('/api/orders');
export const getProducts = () => getJson('/api/products');

export async function createOrder(order) {
  const response = await fetch('/api/orders', {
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
