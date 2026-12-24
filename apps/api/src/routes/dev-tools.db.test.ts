// The dev tools guard (AR-0039): with dev tools off, every /api/dev route is a 404 and the dev
// Commander header is refused; with them on, routes other than the sign-in ones need a caller.

import { DEV_COMMANDER_HEADER, ErrorResponseSchema } from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { useTestApi } from '../testing/harness.js';

const off = useTestApi({ settings: { devTools: false } });
const on = useTestApi();

const accountId = `account-${'1'.repeat(32)}`;

describe('dev tools off', () => {
  it.each([
    ['POST', '/api/dev/token'],
    ['POST', '/api/dev/sign-in-as'],
    ['POST', '/api/dev/sign-up'],
    ['GET', '/api/dev/outbox'],
    ['GET', '/api/dev/scenarios'],
    ['POST', '/api/dev/scenarios/fresh-start/load'],
    ['GET', '/api/dev/galaxies'],
    ['GET', `/api/dev/galaxies/galaxy-${'0'.repeat(32)}/state`],
    ['POST', `/api/dev/galaxies/galaxy-${'0'.repeat(32)}/reset`],
    ['GET', '/api/dev/rate-limit-check'],
  ])('%s %s is 404', async (method, path) => {
    const response = await off().request(path, {
      method,
      headers: { 'content-type': 'application/json' },
      ...(method === 'POST' ? { body: JSON.stringify({ accountId }) } : {}),
    });
    expect(response.status).toBe(404);
  });

  it('refuses the dev Commander header', async () => {
    const response = await off().request(`/api/galaxies/galaxy-${'a'.repeat(32)}/view`, {
      headers: { [DEV_COMMANDER_HEADER]: 'commander-a' },
    });
    expect(response.status).toBe(403);
    expect(ErrorResponseSchema.parse(await response.json()).error.code).toBe('NOT_ALLOWED');
  });
});

describe('dev tools on', () => {
  it('needs a caller for routes other than the sign-in ones', async () => {
    const response = await on().request('/api/dev/rate-limit-check');
    expect(response.status).toBe(401);
    const signedIn = await on().request('/api/dev/rate-limit-check', {
      headers: { [DEV_COMMANDER_HEADER]: 'commander-a' },
    });
    expect(signedIn.status).toBe(200);
  });

  it('answers the sign-in routes from this machine', async () => {
    const response = await on().request('/api/dev/token', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ accountId }),
    });
    // Reached the route (no such account), not refused by the guard.
    expect(response.status).toBe(404);
    expect(ErrorResponseSchema.parse(await response.json()).error.message).toBe(
      'No account with that ID.',
    );
  });
});
