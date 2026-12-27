// Same-origin routing (AR-0038, decision 0091): without a custom domain, the browser reaches the
// API through the web app's own address, which forwards `/api/*` to the API (Render's rewrite
// rule, or Vite's proxy locally). This test puts a small forwarding proxy in front of the API, as
// the web app's origin, and checks that the session works entirely through it: the refresh cookie
// is first-party (host-only, `Path=/api/auth`, `SameSite=Strict`, `HttpOnly`) and refreshing works.

import { createServer, request as forward, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { ProfileResponseSchema, SessionResponseSchema } from '@astral-reach/sim';
import { afterAll, describe, expect, it } from 'vitest';
import { TTL_SAFE_CLOCK_START } from '../testing/clock.js';
import { useTestApi } from '../testing/harness.js';

/** The web app's address: forwards `/api/*` to the API and serves "the app" for anything else. */
async function startWebOrigin(): Promise<{
  origin: string;
  server: Server;
  setTarget(url: string): void;
}> {
  let target = '';
  const server = createServer((req, res) => {
    if (!req.url?.startsWith('/api/')) {
      res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>web</title>');
      return;
    }
    const upstream = new URL(req.url, target);
    const out = forward(
      upstream,
      { method: req.method, headers: { ...req.headers, host: upstream.host } },
      (answer) => {
        res.writeHead(answer.statusCode ?? 502, answer.headers);
        answer.pipe(res);
      },
    );
    req.pipe(out);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return { origin: `http://127.0.0.1:${port}`, server, setTarget: (url) => (target = url) };
}

const web = await startWebOrigin();
// Refresh tokens expire through a TTL index, so the clock starts where they never look expired.
const api = useTestApi({ clockStart: TTL_SAFE_CLOCK_START, settings: { webOrigin: web.origin } });
afterAll(() => new Promise<void>((resolve) => web.server.close(() => resolve())));

const browserHeaders = {
  origin: web.origin,
  'x-requested-with': 'astral-reach',
  'content-type': 'application/json',
};

/** A request from the browser to the web app's own address. */
function viaWeb(
  path: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
) {
  web.setTarget(api().baseUrl);
  const request: RequestInit = {
    method: init.method ?? 'GET',
    headers: { ...browserHeaders, ...init.headers },
  };
  if (init.body !== undefined) request.body = JSON.stringify(init.body);
  return fetch(`${web.origin}${path}`, request);
}

const PASSWORD = 'orbital-lantern-quarry-91';

describe('the session through the web app address', () => {
  it('signs in, keeps a first-party refresh cookie, refreshes and reads the profile', async () => {
    const email = 'same-origin@example.com';
    const signUp = await viaWeb('/api/auth/sign-up', {
      method: 'POST',
      body: {
        email,
        password: PASSWORD,
        displayName: 'Commander Ash',
        dateOfBirth: '1990-04-02',
        termsVersion: 'test',
        acceptTerms: true,
      },
    });
    expect(signUp.status).toBe(202);

    const signIn = await viaWeb('/api/auth/sign-in', {
      method: 'POST',
      body: { email, password: PASSWORD },
    });
    expect(signIn.status).toBe(200);
    const cookie = signIn.headers.getSetCookie().find((c) => c.startsWith('ar_refresh=')) ?? '';
    const [pair = '', ...attributes] = cookie.split('; ');
    expect(pair).toMatch(/^ar_refresh=.+/);
    expect(attributes).toEqual(
      expect.arrayContaining(['Path=/api/auth', 'SameSite=Strict', 'HttpOnly']),
    );
    expect(attributes.some((a) => a.toLowerCase().startsWith('domain='))).toBe(false);

    const refresh = await viaWeb('/api/auth/refresh', {
      method: 'POST',
      headers: { cookie: pair },
    });
    expect(refresh.status).toBe(200);
    const { accessToken } = SessionResponseSchema.parse(await refresh.json());

    const me = await viaWeb('/api/me', { headers: { authorization: `Bearer ${accessToken}` } });
    expect(me.status).toBe(200);
    expect(ProfileResponseSchema.parse(await me.json()).email).toBe(email);
  });

  it('leaves everything outside /api to the web app', async () => {
    const page = await viaWeb('/galaxy/home');
    expect(await page.text()).toContain('<title>web</title>');
  });
});
