import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The browser only talks to this one address, so no CORS setup is needed.
// nginx.conf has the same routes for Docker, and vercel.json has them for Vercel.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '^/api/(auth|orders|admin|reviews)': 'http://localhost:5001',
      '/hubs/orders': { target: 'http://localhost:5001', ws: true },
      '^/api/(products|stock)': 'http://localhost:5002',
      '/hubs/stock': { target: 'http://localhost:5002', ws: true },
    },
  },
});
