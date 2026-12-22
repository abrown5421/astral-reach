// The harness's sample test (AR-0016): health and readiness against the real app and a real
// database. Copy this shape for new API tests.

import { describe, expect, it } from 'vitest';
import { ErrorResponseSchema } from '../http/errors.js';
import { TEST_WEB_ORIGIN, useTestApi } from '../testing/harness.js';
import { HealthResponseSchema, ReadyResponseSchema } from './health.js';

const api = useTestApi();

describe('health and readiness (real database)', () => {
  it('GET /health is ok', async () => {
    expect(await api().get('/health', HealthResponseSchema)).toEqual({ status: 'ok' });
  });

  it('GET /ready pings the test database', async () => {
    expect(await api().get('/ready', ReadyResponseSchema)).toEqual({
      status: 'ready',
      database: 'ok',
    });
  });

  it('answers the web origin and refuses others', async () => {
    const ok = await api().request('/health', { headers: { origin: TEST_WEB_ORIGIN } });
    expect(ok.headers.get('access-control-allow-origin')).toBe(TEST_WEB_ORIGIN);
    const refused = await api().get('/health', ErrorResponseSchema, {
      status: 403,
      headers: { origin: 'https://evil.example' },
    });
    expect(refused.error.code).toBe('ORIGIN_NOT_ALLOWED');
  });
});
