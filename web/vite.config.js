import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The browser only talks to this one address, so no CORS setup is needed.
// nginx.conf has the same routes for the Docker version.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/orders': 'http://localhost:5001',
      '/hubs': { target: 'http://localhost:5001', ws: true },
      '/api/products': 'http://localhost:5002',
    },
  },
});
