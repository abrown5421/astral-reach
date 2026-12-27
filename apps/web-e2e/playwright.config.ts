// Browser tests (AR-0062, 0051): a small set of key flows, usually starting from a scenario.
//
// `npx nx run web-e2e:e2e` builds the sim, API and web app, then Playwright starts the API (test
// settings, dev tools on, a fresh database) and the web dev server, runs the tests, and stops both.
// The ports (3021, 5183) are the suite's own, so it runs beside a local API and web app. On failure
// a test keeps its trace and screenshot in apps/web-e2e/test-results.
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';
import { E2E_DATABASE_PREFIX } from './databases';
import { API_URL, WEB_URL } from './tests/urls';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const CI = process.env['CI'] !== undefined;

// Set once in the main process; Playwright's workers inherit them.
process.env['E2E_DATABASE'] ??= `${E2E_DATABASE_PREFIX}${randomBytes(4).toString('hex')}`;
process.env['E2E_SIGNING_KEY'] ??= signingKey();

/** A new access-token signing key for this run only, as `npm run auth:keygen` makes one. */
function signingKey(): string {
  const jwk = generateKeyPairSync('ed25519').privateKey.export({ format: 'jwk' });
  return JSON.stringify({ kty: 'OKP', crv: 'Ed25519', x: jwk.x, d: jwk.d, kid: 'at-e2e' });
}

/** The API's settings. Locally the rest (MONGODB_URI) comes from the repo .env; CI sets MONGODB_TEST_URI. */
const apiEnv: Record<string, string> = {
  APP_ENV: 'test',
  PORT: new URL(API_URL).port,
  WEB_ORIGIN: WEB_URL,
  LOG_LEVEL: 'warn',
  DEV_TOOLS: 'on',
  DATABASE_NAME: process.env['E2E_DATABASE'],
  ACCESS_TOKEN_SIGNING_KEY: process.env['E2E_SIGNING_KEY'],
  ...(process.env['MONGODB_TEST_URI'] ? { MONGODB_URI: process.env['MONGODB_TEST_URI'] } : {}),
};

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  // One worker: the tests share the API's dev clock.
  workers: 1,
  fullyParallel: false,
  forbidOnly: CI,
  retries: 0,
  timeout: 30_000,
  reporter: CI
    ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]]
    : 'list',
  globalSetup: './global-setup.ts',
  globalTeardown: './global-teardown.ts',
  use: {
    baseURL: WEB_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: [
    {
      command: 'node --env-file-if-exists=.env apps/api/dist/main.js',
      cwd: ROOT,
      env: apiEnv,
      url: `${API_URL}/ready`,
      reuseExistingServer: false,
      timeout: 60_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      // --bypass-lock: Vite refuses a second dev server for the app otherwise, and a local `npm run
      // web` is often already running (on its own port).
      command: `npx vite apps/web --port ${new URL(WEB_URL).port} --strictPort --bypass-lock`,
      cwd: ROOT,
      env: { WEB_API_PROXY: API_URL },
      url: WEB_URL,
      reuseExistingServer: false,
      timeout: 60_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
});
