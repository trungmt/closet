import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Listen on every interface, so the phone on the same Wi-Fi can open the
    // page (ADR 0019). The backend itself stays on loopback.
    host: true,
    port: 5173,
    strictPort: true,
    // One origin: the page and the API are both served from here, so the
    // browser makes no cross-origin request and needs no CORS (ADR 0019).
    // Vite's own CORS for localhost origins is off too: no page needs it.
    cors: false,
    proxy: {
      '/api': process.env.API_ORIGIN ?? 'http://127.0.0.1:3000',
    },
  },
});
