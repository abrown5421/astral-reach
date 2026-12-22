// API tests (AR-0016). Database tests talk to a real MongoDB (Atlas locally, a service container
// in CI), so they get longer timeouts than pure unit tests.

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
