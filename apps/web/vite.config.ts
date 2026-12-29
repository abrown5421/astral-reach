// The web app's Vite and Vitest config (AR-0048). The browser talks to one site (0091): the app
// calls the API at `/api` on its own address, and locally this dev server forwards `/api` to the
// API, so the refresh cookie is first-party. WEB_API_PROXY points it at another local API.

import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const DEFAULT_API = 'http://localhost:3000';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: process.env['WEB_API_PROXY'] ?? DEFAULT_API } },
  },
  preview: { port: 4173, strictPort: true },
  build: { outDir: 'dist', emptyOutDir: true },
  test: {
    environment: 'jsdom',
    // React Testing Library unmounts after each test by itself when `afterEach` is a global.
    globals: true,
    // Process stylesheets so `?raw` imports carry their text (the token checks read tokens.css).
    css: true,
    // Shared test settings (the wait for elements to appear).
    setupFiles: ['src/test-setup.ts'],
  },
});
