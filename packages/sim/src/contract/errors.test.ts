import { describe, expect, it } from 'vitest';
import { ErrorResponseSchema, REQUEST_ID_HEADER } from './errors.js';

const requestId = '0b6f1c2e-8d3a-4c5b-9e7f-1a2b3c4d5e6f';

describe('ErrorResponseSchema', () => {
  it('accepts the minimal shape and one with details', () => {
    expect(
      ErrorResponseSchema.parse({
        error: { code: 'NOT_FOUND', message: 'No such galaxy.', requestId },
      }),
    ).toBeTruthy();
    expect(
      ErrorResponseSchema.parse({
        error: {
          code: 'VALIDATION',
          message: 'The command is invalid.',
          requestId,
          details: { issues: [{ path: 'fleetId', message: 'Required' }], storedVersion: 3 },
        },
      }),
    ).toBeTruthy();
  });

  it('rejects a missing request ID, a bad code, or extra fields', () => {
    for (const error of [
      { code: 'NOT_FOUND', message: 'x' },
      { code: 'not-found', message: 'x', requestId },
      { code: 'NOT_FOUND', message: 'x', requestId, stack: 'at ...' },
    ]) {
      expect(ErrorResponseSchema.safeParse({ error }).success).toBe(false);
    }
    expect(
      ErrorResponseSchema.safeParse({
        error: { code: 'VALIDATION', message: 'x', requestId, details: { issues: [{ path: 1 }] } },
      }).success,
    ).toBe(false);
  });

  it('names the request ID header', () => {
    expect(REQUEST_ID_HEADER).toBe('X-Request-Id');
  });
});
