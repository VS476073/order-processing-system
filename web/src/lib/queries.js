import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, inBackOffice } from './api.js';
import { CATALOGUE, featuredFirst } from './catalogue.js';

// TanStack Query keeps the answers in a cache. Every screen that uses the same key shares one
// request, and a live event only has to mark a key as outdated to refresh all of them.

/** The shop and the back office each have one, because they are signed in separately. */
export const newQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Asking again does not help when the visitor is not signed in or the page does not exist.
      retry: (failures, error) => !(error.status >= 400 && error.status < 500) && failures < 4,
    },
  },
});

const inOrder = (products) => [...products].sort(featuredFirst);

/**
 * All products. Until the server answers, `live` is false and the built-in catalogue is used:
 * everything can be looked at, but the stock (`available`) is not known yet.
 */
export function useProducts() {
  const { data, error, refetch } = useQuery({ queryKey: ['products'], queryFn: () => api('/products'), select: inOrder });
  return { products: data ?? CATALOGUE, live: Boolean(data), error, refetch };
}

// Visitors of the back office once shared the sign-in of the shop. There they count as signed out.
const withoutVisitors = (account) => (account?.role === 'Viewer' && !inBackOffice() ? null : account);

export const useAccount = () =>
  useQuery({ queryKey: ['account'], queryFn: () => api('/auth/me'), staleTime: Infinity, select: withoutVisitors });

export const canShop = (account) => account?.role === 'Customer' || account?.role === 'Admin';

// A live event can be missed, for example when a service restarts, so an order
// that is still moving is also polled.
const pollSeconds = { Pending: 1.5, Paid: 20, Shipped: 20 };
const pollWhileMoving = (query) => {
  const seconds = [query.state.data ?? []].flat().map((order) => pollSeconds[order.status]).filter(Boolean);
  return seconds.length > 0 && Math.min(...seconds) * 1000;
};

export const useOrders = (enabled) =>
  useQuery({ queryKey: ['orders', 'list'], queryFn: () => api('/orders'), enabled, refetchInterval: pollWhileMoving });

export const useOrder = (id) =>
  useQuery({ queryKey: ['orders', id], queryFn: () => api(`/orders/${id}`), enabled: Boolean(id), refetchInterval: pollWhileMoving });

/** Average stars of every product that has a review, by product id. */
export function useRatings() {
  const { data } = useQuery({ queryKey: ['reviews'], queryFn: () => api('/reviews') });
  return Object.fromEntries((data ?? []).map((rating) => [rating.productId, rating]));
}

export const useReviews = (productId) =>
  useQuery({ queryKey: ['reviews', productId], queryFn: () => api(`/reviews/${productId}`) });

/** Runs a POST request, then refreshes the given keys. */
export function useAction(run, refresh = []) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSettled: () => Promise.all(refresh.map((key) => client.invalidateQueries({ queryKey: [key] }))),
  });
}

/** Signs in, registers, starts a guest visit or signs out. */
export function useSignIn() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ way, ...details }) => api(`/auth/${way}`, details),
    onSuccess: (account) => {
      // Orders of the previous account must not stay on screen.
      client.removeQueries({ queryKey: ['orders'] });
      client.removeQueries({ queryKey: ['admin'] });
      client.invalidateQueries({ queryKey: ['reviews'] });
      client.setQueryData(['account'], account);
    },
  });
}
