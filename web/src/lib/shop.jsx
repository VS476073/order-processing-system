import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useProducts } from './queries.js';

const ShopContext = createContext(null);
export const useShop = () => useContext(ShopContext);

/** State that is saved in this browser, so it is still there after a reload. */
function useStored(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Private browsing can refuse storage. The page still works until it is closed.
    }
  }, [key, value]);
  return [value, setValue];
}

export const MAX_QUANTITY = 20;

/** The cart, the theme and short messages. Everything from the server lives in queries.js. */
export function ShopProvider({ children }) {
  const { data: products } = useProducts();
  const [quantities, setQuantities] = useStored('cart', {});
  const [theme, setTheme] = useStored(
    'theme', window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const setQuantity = useCallback((id, quantity) => {
    setQuantities((current) => {
      const { [id]: _, ...rest } = current;
      return quantity > 0 ? { ...rest, [id]: Math.min(quantity, MAX_QUANTITY) } : rest;
    });
  }, [setQuantities]);

  const add = useCallback((product, quantity = 1, { quiet = false } = {}) => {
    setQuantities((current) => ({
      ...current,
      [product.id]: Math.min((current[product.id] ?? 0) + quantity, MAX_QUANTITY),
    }));
    if (!quiet) setToast({ text: `${product.name} is in your cart`, id: Date.now() });
  }, [setQuantities]);

  // The cart stores only ids and amounts. Names and prices always come from the live catalogue.
  const lines = useMemo(() => (products ?? [])
    .filter((product) => quantities[product.id])
    .map((product) => ({ product, quantity: quantities[product.id] })), [products, quantities]);

  const value = {
    lines,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    total: lines.reduce((sum, line) => sum + line.quantity * line.product.price, 0),
    add,
    setQuantity,
    clear: () => setQuantities({}),
    cartOpen,
    setCartOpen,
    dark: theme === 'dark',
    toggleTheme: () => setTheme(theme === 'dark' ? 'light' : 'dark'),
    toast,
  };

  return <ShopContext value={value}>{children}</ShopContext>;
}
