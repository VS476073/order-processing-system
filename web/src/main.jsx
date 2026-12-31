import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { createHashRouter, redirect, RouterProvider } from 'react-router';
import '@fontsource-variable/host-grotesk';
import './styles/base.css';
import './styles/shop.css';
import './styles/orders.css';
import Layout from './components/Layout.jsx';
import { newQueryClient } from './lib/queries.js';
import { ShopProvider } from './lib/shop.jsx';
import Account from './pages/Account.jsx';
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

// Customers never download the back office. Its pages follow only after the super admin has signed in.
const BackOffice = lazy(() => import('./components/BackOffice.jsx'));
const AdminOrders = lazy(() => import('./components/AdminOrders.jsx'));
const AdminSales = lazy(() => import('./components/AdminSales.jsx'));
const AdminStock = lazy(() => import('./components/AdminStock.jsx'));
const Messages = lazy(() => import('./pages/Messages.jsx'));

// After an update of the site the old files are gone, so a page that is still open loads again.
window.addEventListener('vite:preloadError', () => window.location.reload());

const queryClient = newQueryClient();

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
      { path: '*', element: <NotFound /> },
    ],
  },
  // Where the shop is run from: another look, another sign-in, and no link from the shop.
  {
    path: '/admin',
    element: <Suspense><BackOffice /></Suspense>,
    children: [
      { index: true, element: <AdminSales /> },
      { path: 'orders', element: <AdminOrders /> },
      { path: 'stock', element: <AdminStock /> },
      { path: 'messages/:id?', element: <Messages /> },
      { path: '*', loader: () => redirect('/admin') },
    ],
  },
  // The address of the messages page before it moved.
  { path: '/system/:id?', loader: ({ params }) => redirect(`/admin/messages/${params.id ?? ''}`) },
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
