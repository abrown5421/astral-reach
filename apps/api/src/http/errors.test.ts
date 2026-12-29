// Error mapping and the error format (AR-0018): every mapping returns the right status, every
// error response matches the contract and carries the request ID, and production hides internals.

import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { ErrorResponseSchema, REQUEST_ID_HEADER, type RejectionCode } from '@astral-reach/sim';
import express from 'express';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApp } from '../app.js';
import { DocumentValidationError } from '../database/collection.js';
import { createMemoryLogger, type MemoryLogger } from '../logging/logger.js';
import { listen } from '../server.js';
import type { AppEnv } from '../settings.js';
import type { GalaxyStoreError } from '../stores/galaxies.js';
import {
  ApiError,
  ERROR_STATUS,
  errorHandler,
  notFound,
  rejectionError,
  storeError,
  validationError,
} from './errors.js';
import { requestContextMiddleware } from './request-context.js';
import {
  uncountedRateLimits,
  unusedTextStore,
  unusedInviteStore,
  unusedAccountStore,
  unusedEmailTokens,
  unusedMailer,
  unusedGalaxyStore,
  unusedRefreshTokens,
} from '../testing/stubs.js';
import { TEST_AUTH_SETTINGS } from '../testing/keys.js';

const servers: Server[] = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((s) => new Promise((done) => s.close(done))));
});

/** An app whose `/throw` route throws whatever `make` returns. */
async function throwing(make: () => unknown, appEnv: AppEnv = 'test') {
  const logger = createMemoryLogger();
  const app = express();
  app.use(requestContextMiddleware(logger));
  app.get('/throw', () => {
    throw make();
  });
  app.get('/async', async () => {
    await Promise.resolve();
    throw make();
  });
  app.use(notFound);
  app.use(errorHandler(appEnv));
  const server = await listen(app, 0);
  servers.push(server);
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { base, logger };
}

async function errorOf(response: Response) {
  const body = ErrorResponseSchema.parse(await response.json());
  expect(body.error.requestId).toBe(response.headers.get(REQUEST_ID_HEADER));
  return body.error;
}

describe('mappings', () => {
  const rejections: [RejectionCode, number, string][] = [
    ['VALIDATION', 400, 'VALIDATION'],
    ['UNKNOWN_COMMAND', 400, 'UNKNOWN_COMMAND'],
    ['NOT_ALLOWED', 403, 'NOT_ALLOWED'],
    ['NOT_FOUND', 404, 'NOT_FOUND'],
    ['INVALID_CONTEXT', 422, 'RULE_REJECTED'],
    ['CONFLICT', 422, 'RULE_REJECTED'],
    ['HANDLER_ERROR', 500, 'INTERNAL'],
  ];

  it.each(rejections)('sim rejection %s → %i %s', async (rejection, status, code) => {
    const api = await throwing(() =>
      rejectionError({ code: rejection, message: 'The rule says no.' }),
    );
    const res = await fetch(`${api.base}/throw`);
    expect(res.status).toBe(status);
    const error = await errorOf(res);
    expect(error.code).toBe(code);
    if (status < 500) {
      expect(error.message).toBe('The rule says no.');
      expect(error.details?.rejection).toBe(rejection);
    }
  });

  const storeErrors: [GalaxyStoreError, number, string][] = [
    [{ code: 'NOT_FOUND', galaxyId: 'g' }, 404, 'NOT_FOUND'],
    [{ code: 'ALREADY_EXISTS', galaxyId: 'g' }, 409, 'ALREADY_EXISTS'],
    [{ code: 'CONFLICT', galaxyId: 'g', expectedVersion: 1, storedVersion: 2 }, 409, 'CONFLICT'],
    [
      {
        code: 'GENERATOR_VERSION_CHANGED',
        galaxyId: 'g',
        storedGeneratorVersion: 1,
        attemptedGeneratorVersion: 2,
      },
      500,
      'INTERNAL',
    ],
  ];

  it.each(storeErrors)('store error %o → %i %s', async (failure, status, code) => {
    const api = await throwing(() => storeError(failure));
    const res = await fetch(`${api.base}/throw`);
    expect(res.status).toBe(status);
    expect((await errorOf(res)).code).toBe(code);
  });

  it('validation errors list issues without values', async () => {
    const schema = z.strictObject({ fleetId: z.string(), count: z.number().int() });
    const result = schema.safeParse({ fleetId: 7, count: 'secret-value' });
    const api = await throwing(() => !result.success && validationError(result.error));
    const res = await fetch(`${api.base}/throw`);
    expect(res.status).toBe(400);
    const error = await errorOf(res);
    expect(error.code).toBe('VALIDATION');
    expect(error.details?.issues?.map((issue) => issue.path)).toEqual(['fleetId', 'count']);
    expect(JSON.stringify(error)).not.toContain('secret-value');
  });

  it('rate limiting and unauthenticated have their statuses', async () => {
    for (const [code, status] of [
      ['RATE_LIMITED', 429],
      ['UNAUTHENTICATED', 401],
    ] as const) {
      const api = await throwing(() => new ApiError(code, 'Slow down.'));
      const res = await fetch(`${api.base}/throw`);
      expect(res.status).toBe(status);
      expect((await errorOf(res)).code).toBe(code);
    }
  });

  it('every code in the table has a 4xx or 5xx status', () => {
    for (const status of Object.values(ERROR_STATUS)) {
      expect(status).toBeGreaterThanOrEqual(400);
      expect(status).toBeLessThan(600);
    }
  });
});

describe('unexpected errors', () => {
  const internal = () => new Error('db password=hunter2 at /srv/app.js');

  it('outside local and test: a generic message, no stack, no internal message', async () => {
    for (const appEnv of ['staging', 'production'] as const) {
      const api = await throwing(internal, appEnv);
      for (const path of ['/throw', '/async']) {
        const res = await fetch(`${api.base}${path}`);
        expect(res.status).toBe(500);
        const error = await errorOf(res);
        expect(error).toEqual({
          code: 'INTERNAL',
          message: 'Something went wrong.',
          requestId: res.headers.get(REQUEST_ID_HEADER),
        });
        const text = JSON.stringify(error);
        expect(text).not.toContain('hunter2');
        expect(text).not.toContain('app.js');
      }
    }
  });

  it('hides server-side ApiError messages too, outside local and test', async () => {
    const api = await throwing(
      () => new ApiError('INTERNAL', 'generator version mismatch on galaxy-1'),
      'production',
    );
    const error = await errorOf(await fetch(`${api.base}/throw`));
    expect(error.message).toBe('Something went wrong.');
    expect(error.details).toBeUndefined();
  });

  it('in local and test: shows the internal message and stack in details', async () => {
    for (const appEnv of ['local', 'test'] as const) {
      const api = await throwing(internal, appEnv);
      const error = await errorOf(await fetch(`${api.base}/throw`));
      expect(error.message).toBe('Something went wrong.');
      const shown = error.details?.internal as { message: string; stack: string };
      expect(shown.message).toContain('hunter2');
      expect(shown.stack).toContain('Error');
    }
  });

  it('logs the error with its request ID and stack, redacted', async () => {
    const api = await throwing(internal, 'production');
    const res = await fetch(`${api.base}/throw`);
    const requestId = res.headers.get(REQUEST_ID_HEADER);
    const logged = api.logger.entries.find((e) => e.level === 'error');
    expect(logged?.msg).toBe('Unhandled error');
    expect(logged?.requestId).toBe(requestId);
    expect(JSON.stringify(logged)).toContain('stack');
    expect(JSON.stringify(api.logger.entries)).not.toContain('hunter2');
  });

  it('treats invalid stored documents as server errors', async () => {
    const api = await throwing(
      () => new DocumentValidationError('galaxies', 'read', ['timers: Invalid input'], 'abc'),
      'production',
    );
    const res = await fetch(`${api.base}/throw`);
    expect(res.status).toBe(500);
    expect(api.logger.entries.find((e) => e.level === 'error')?.msg).toBe(
      'Invalid stored document',
    );
  });
});

describe('request IDs and access logs', () => {
  async function app(logger: MemoryLogger) {
    const created = createApp({
      settings: {
        appEnv: 'test',
        port: 0,
        mongodbUri: 'mongodb://unused',
        webOrigin: 'http://localhost:5173',
        logLevel: 'debug',
        trustProxyHops: 0,
        devTools: true,
        aiText: false,
        ...TEST_AUTH_SETTINGS,
      },
      ping: async () => {},
      serverNow: () => 0,
      logger,
      galaxies: unusedGalaxyStore,
      accounts: unusedAccountStore,
      refreshTokens: unusedRefreshTokens,
      emailTokens: unusedEmailTokens,
      mailer: unusedMailer,
      rateLimits: uncountedRateLimits,
      texts: unusedTextStore,
      invites: unusedInviteStore,
    });
    const server = await listen(created, 0);
    servers.push(server);
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }

  it('every response carries a unique request ID, including refusals and errors', async () => {
    const base = await app(createMemoryLogger());
    const responses = await Promise.all([
      fetch(`${base}/health`),
      fetch(`${base}/nowhere`),
      fetch(`${base}/health`, { headers: { origin: 'https://evil.example' } }),
      fetch(`${base}/health`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{',
      }),
    ]);
    const ids = responses.map((res) => res.headers.get(REQUEST_ID_HEADER));
    for (const id of ids) expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(new Set(ids).size).toBe(ids.length);
    for (const res of responses.slice(1)) await errorOf(res);
  });

  it('logs each request as JSON with its request ID, without the query string', async () => {
    const logger = createMemoryLogger();
    const base = await app(logger);
    const res = await fetch(`${base}/health?token=abc123`);
    await res.text();
    await new Promise((resolve) => setImmediate(resolve));
    const access = logger.entries.find((e) => e.msg === 'request');
    expect(access).toMatchObject({
      level: 'info',
      method: 'GET',
      path: '/health',
      status: 200,
      requestId: res.headers.get(REQUEST_ID_HEADER),
    });
    expect(typeof access?.durationMs).toBe('number');
    expect(JSON.stringify(logger.entries)).not.toContain('abc123');
    expect(access).not.toHaveProperty('forwardedEntries');
  });

  it('counts X-Forwarded-For entries without logging the addresses', async () => {
    const logger = createMemoryLogger();
    const base = await app(logger);
    const res = await fetch(`${base}/health`, {
      headers: { 'x-forwarded-for': '198.51.100.1, 203.0.113.7' },
    });
    await res.text();
    await new Promise((resolve) => setImmediate(resolve));
    expect(logger.entries.find((e) => e.msg === 'request')).toMatchObject({ forwardedEntries: 2 });
    expect(JSON.stringify(logger.entries)).not.toMatch(/198\.51|203\.0/);
  });
});
