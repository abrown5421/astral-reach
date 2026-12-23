// The in-house cookie helpers (AR-0026).

import { describe, expect, it } from 'vitest';
import { parseCookies, serializeCookie } from './cookies.js';

describe('parseCookies', () => {
  it('reads name=value pairs', () => {
    expect(parseCookies('a=1; ar_refresh=abc-DEF_9; b=x.y~z')).toEqual({
      a: '1',
      ar_refresh: 'abc-DEF_9',
      b: 'x.y~z',
    });
  });

  it('handles a missing or empty header', () => {
    expect(parseCookies(undefined)).toEqual({});
    expect(parseCookies('')).toEqual({});
  });

  it('unquotes values, keeps the first of a name, and skips malformed pairs', () => {
    expect(parseCookies('a="1"; a=2; =x; noequals; bad name=1; c=has space; d=ok')).toEqual({
      a: '1',
      d: 'ok',
    });
  });
});

describe('serializeCookie', () => {
  const base = {
    path: '/api/auth',
    maxAgeSeconds: 60.9,
    httpOnly: true,
    secure: false,
    sameSite: 'Strict',
  } as const;

  it('writes the attributes, never a Domain', () => {
    expect(serializeCookie('ar_refresh', 'tok', base)).toBe(
      'ar_refresh=tok; Path=/api/auth; Max-Age=60; SameSite=Strict; HttpOnly',
    );
    const secure = serializeCookie('ar_refresh', 'tok', { ...base, secure: true });
    expect(secure).toMatch(/; Secure$/);
    expect(secure).not.toMatch(/domain/i);
  });

  it('clamps Max-Age at 0', () => {
    expect(serializeCookie('a', '', { ...base, maxAgeSeconds: -5 })).toContain('Max-Age=0');
  });

  it('refuses names, values and paths that could inject attributes', () => {
    expect(() => serializeCookie('a;b', 'x', base)).toThrow();
    expect(() => serializeCookie('a', 'x; Domain=evil', base)).toThrow();
    expect(() => serializeCookie('a', 'x', { ...base, path: '/; Domain=evil' })).toThrow();
  });
});
