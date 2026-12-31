import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createHashRouter, RouterProvider } from 'react-router';
import '@fontsource-variable/host-grotesk';
import './styles/base.css';
import './styles/shop.css';
import './styles/orders.css';
import './styles/admin.css';
import Layout from './components/Layout.jsx';
import { ShopProvider } from './lib/shop.jsx';
import Account from './pages/Account.jsx';
import Admin from './pages/Admin.jsx';
import Checkout from './pages/Checkout.jsx';
import Help from './pages/Help.jsx';
import Home from './pages/Home.jsx';
import Invoice from './pages/Invoice.jsx';
import NotFound from './pages/NotFound.jsx';
import Order from './pages/Order.jsx';
import Orders from './pages/Orders.jsx';
import Product from './pages/Product.jsx';
import Saved from './pages/Saved.jsx';
import Shop from './pages/Shop.jsx';
import System from './pages/System.jsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Asking again does not help when the visitor is not signed in or the page does not exist.
      retry: (failures, error) => !(error.status >= 400 && error.status < 500) && failures < 4,
    },
  },
});

// Addresses look like /#/orders, so any web server can host the page without extra rules.
const router = createHashRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/shop', element: <Shop /> },
      { path: '/product/:id', element: <Product /> },
      { path: '/saved', element: <Saved /> },
      { path: '/checkout', element: <Checkout /> },
      { path: '/account', element: <Account /> },
      { path: '/orders', element: <Orders /> },
      { path: '/orders/:id', element: <Order /> },
      { path: '/orders/:id/invoice', element: <Invoice /> },
      { path: '/help', element: <Help /> },
      { path: '/system/:id?', element: <System /> },
      { path: '/admin/:view?', element: <Admin /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ShopProvider>
        <RouterProvider router={router} />
      </ShopProvider>
    </QueryClientProvider>
  </StrictMode>,
);
