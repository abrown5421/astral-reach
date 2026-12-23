import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from './errors.js';
import { isLoopback, loopbackOnly } from './loopback.js';

describe('isLoopback', () => {
  it.each(['127.0.0.1', '127.8.9.10', '::1', '::ffff:127.0.0.1'])('accepts %s', (address) => {
    expect(isLoopback(address)).toBe(true);
  });

  it.each(['192.168.1.20', '10.0.0.5', '::ffff:192.168.1.20', 'fe80::1', '0.0.0.0', '', undefined])(
    'refuses %s',
    (address) => {
      expect(isLoopback(address)).toBe(false);
    },
  );
});

describe('loopbackOnly', () => {
  const run = (remoteAddress: string, headers: Record<string, string> = {}) => {
    const next = vi.fn();
    const req = { socket: { remoteAddress }, headers } as unknown as Request;
    loopbackOnly()(req, {} as Response, next);
    return next;
  };

  it('lets a request from this machine through', () => {
    expect(run('127.0.0.1')).toHaveBeenCalledOnce();
  });

  it('refuses another machine with 403 NOT_LOOPBACK, whatever X-Forwarded-For claims', () => {
    let thrown: unknown;
    try {
      run('192.168.1.20', { 'x-forwarded-for': '127.0.0.1' });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ApiError);
    expect(thrown).toMatchObject({ code: 'NOT_ALLOWED', details: { reason: 'NOT_LOOPBACK' } });
  });
});
