import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api.js';

// TanStack Query keeps the answers in a cache. Every screen that uses the same key shares one
// request, and a live event only has to mark a key as outdated to refresh all of them.

export const useProducts = () => useQuery({ queryKey: ['products'], queryFn: () => api('/products') });

export const useAccount = () =>
  useQuery({ queryKey: ['account'], queryFn: () => api('/auth/me'), staleTime: Infinity });

export const canShop = (account) => account?.role === 'Customer' || account?.role === 'Admin';

// A live event can be missed, for example when a service restarts,
// so an order that is waiting for the stock check is also polled.
const pollWhilePending = (isPending) => (query) => (query.state.data && isPending(query.state.data) ? 1500 : false);

export const useOrders = (enabled) =>
  useQuery({
    queryKey: ['orders', 'list'],
    queryFn: () => api('/orders'),
    enabled,
    refetchInterval: pollWhilePending((orders) => orders.some((order) => order.status === 'Pending')),
  });

export const useOrder = (id) =>
  useQuery({
    queryKey: ['orders', id],
    queryFn: () => api(`/orders/${id}`),
    enabled: Boolean(id),
    refetchInterval: pollWhilePending((order) => order.status === 'Pending'),
  });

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
      client.setQueryData(['account'], account);
    },
  });
}
