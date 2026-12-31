import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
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

const MAX_QUANTITY = 20;
const RECENT = 5;

/** How many of a product one order can have. While the stock is not known yet, only the general limit counts. */
export const limitOf = (product) => Math.min(MAX_QUANTITY, product.available ?? MAX_QUANTITY);

/** Cart, saved and recently viewed products, theme and short messages. Everything from the server lives in queries.js. */
export function ShopProvider({ children }) {
  const { products } = useProducts();
  const [quantities, setQuantities] = useStored('cart', {});
  const [savedIds, setSavedIds] = useStored('saved', []);
  const [recentIds, setRecentIds] = useStored('recent', []);
  const [theme, setTheme] = useStored(
    'theme', window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const [toast, setToast] = useState(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    // Colours the browser's own bar on phones like the top of the page.
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#0e1a2b' : '#ffffff';
  }, [theme]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const say = useCallback((text) => setToast({ text, id: Date.now() }), []);

  // The cart stores only ids and amounts. Names, prices and stock always come from the live
  // catalogue, so a line never asks for more than there is.
  const lines = useMemo(() => products
    .filter((product) => quantities[product.id])
    .map((product) => {
      const wanted = quantities[product.id];
      return { product, wanted, quantity: Math.min(wanted, limitOf(product)) };
    }), [products, quantities]);

  const setQuantity = useCallback((id, quantity) => {
    setQuantities((current) => {
      const { [id]: _, ...rest } = current;
      return quantity > 0 ? { ...rest, [id]: quantity } : rest;
    });
  }, [setQuantities]);

  /** Returns false when the cart already holds all there is. */
  function add(product, quantity = 1, { quiet = false } = {}) {
    const limit = limitOf(product);
    const inCart = Math.min(quantities[product.id] ?? 0, limit);
    if (inCart >= limit) {
      say(limit === 0 ? `${product.name} is sold out` : `Your cart already has ${limit}, the most you can order now`);
      return false;
    }
    setQuantity(product.id, Math.min(inCart + quantity, limit));
    if (!quiet) say(`${product.name} is in your cart`);
    return true;
  }

  const remember = useCallback((id) => {
    setRecentIds((ids) => [id, ...ids.filter((other) => other !== id)].slice(0, RECENT));
  }, [setRecentIds]);

  const value = {
    lines,
    orderable: lines.filter((line) => line.quantity > 0),
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    total: lines.reduce((sum, line) => sum + line.quantity * line.product.price, 0),
    add,
    setQuantity,
    /** Puts the products of an earlier order in the cart again. */
    refill: (orderLines) => setQuantities((current) => ({
      ...current, ...Object.fromEntries(orderLines.map((line) => [line.productId, line.quantity])),
    })),
    clear: () => setQuantities({}),
    savedIds,
    toggleSaved: (id) => setSavedIds((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [id, ...ids])),
    recentIds,
    remember,
    dark: theme === 'dark',
    toggleTheme: () => setTheme(theme === 'dark' ? 'light' : 'dark'),
    toast,
    say,
  };

  return <ShopContext value={value}>{children}</ShopContext>;
}

/**
 * The cart is a step in the browser history, so the back button of a phone closes it
 * instead of leaving the page behind it.
 */
export function useCartDrawer() {
  const location = useLocation();
  const navigate = useNavigate();
  const isOpen = Boolean(location.state?.cartOpen);
  return {
    isOpen,
    open: () => !isOpen && navigate(location.pathname + location.search, { state: { cartOpen: true }, preventScrollReset: true }),
    close: () => navigate(-1),
    /** Goes to another page from inside the cart. Back then returns to the page before the cart. */
    leaveTo: (path) => navigate(path, { replace: true }),
  };
}
