// Password hashing and rules (AR-0028, 0109).

import * as crypto from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CURRENT_PARAMS,
  hashPassword,
  needsRehash,
  passwordProblem,
  verifyNothing,
  verifyPassword,
} from './passwords.js';

// Count scrypt calls and constant-time compares without changing what they do.
vi.mock('node:crypto', async (importOriginal) => {
  const original = await importOriginal<typeof import('node:crypto')>();
  return {
    ...original,
    scrypt: vi.fn(original.scrypt),
    timingSafeEqual: vi.fn(original.timingSafeEqual),
  };
});

const PASSWORD = 'correct horse battery';
const B64URL = '[A-Za-z0-9_-]';

beforeEach(() => {
  vi.mocked(crypto.scrypt).mockClear();
  vi.mocked(crypto.timingSafeEqual).mockClear();
});

describe('hashPassword and verifyPassword', () => {
  it('stores scrypt with its parameters and a salt, and verifies', async () => {
    const hash = await hashPassword(PASSWORD);
    const { N, r, p } = CURRENT_PARAMS;
    const parts = hash.split('$');
    expect(parts.slice(0, 4)).toEqual(['scrypt', String(N), String(r), String(p)]);
    expect(parts[4]).toMatch(new RegExp(`^${B64URL}{22}$`));
    expect(parts[5]).toMatch(new RegExp(`^${B64URL}{43}$`));
    expect(hash).not.toContain(PASSWORD);
    expect(await verifyPassword(PASSWORD, hash)).toBe(true);
    expect(await verifyPassword(`${PASSWORD}!`, hash)).toBe(false);
    expect(await verifyPassword('', hash)).toBe(false);
  });

  it('salts every hash', async () => {
    expect(await hashPassword(PASSWORD)).not.toBe(await hashPassword(PASSWORD));
  });

  it('compares in constant time', async () => {
    const hash = await hashPassword(PASSWORD);
    await verifyPassword('wrong password here', hash);
    expect(crypto.timingSafeEqual).toHaveBeenCalledTimes(1);
  });

  it('treats equivalent Unicode forms as the same password (NFKC)', async () => {
    const hash = await hashPassword('café au lait sky');
    expect(await verifyPassword('café au lait sky', hash)).toBe(true);
  });

  it('verifies hashes made with older parameters, and flags them for rehashing', async () => {
    const salt = Buffer.from('0123456789abcdef');
    const key = crypto.scryptSync(PASSWORD.normalize('NFKC'), salt, 32, { N: 1024, r: 8, p: 1 });
    const old = ['scrypt', 1024, 8, 1, salt.toString('base64url'), key.toString('base64url')].join(
      '$',
    );
    expect(await verifyPassword(PASSWORD, old)).toBe(true);
    expect(needsRehash(old)).toBe(true);
    expect(needsRehash(await hashPassword(PASSWORD))).toBe(false);
  });

  it('refuses malformed hashes', async () => {
    const bad = ['', 'plain', ['scrypt', 1000, 8, 1, 'abc', 'def'].join('$'), 'bcrypt-10-x'];
    for (const stored of bad) {
      expect(await verifyPassword(PASSWORD, stored)).toBe(false);
      expect(needsRehash(stored)).toBe(true);
    }
  });

  it('verifyNothing does a full hash, like a real check', async () => {
    await verifyNothing(PASSWORD); // makes its constant hash once
    vi.mocked(crypto.scrypt).mockClear();
    expect(await verifyNothing(PASSWORD)).toBe(false);
    expect(crypto.scrypt).toHaveBeenCalledTimes(1);
    expect(vi.mocked(crypto.scrypt).mock.calls[0]?.[3]).toMatchObject(CURRENT_PARAMS);
    expect(crypto.timingSafeEqual).toHaveBeenCalled();
  });
});

describe('passwordProblem', () => {
  it('accepts a long passphrase with no composition rules', () => {
    expect(passwordProblem('purple elephants dance')).toBeUndefined();
    expect(passwordProblem('alllowercaseletters')).toBeUndefined();
    expect(passwordProblem('🚀🚀🌕 to the moon')).toBeUndefined();
  });

  it('refuses short and long passwords, counting characters, not bytes', () => {
    expect(passwordProblem('elevenchars')).toBe('Use at least 12 characters.');
    expect(passwordProblem('🚀'.repeat(11))).toBe('Use at least 12 characters.');
    expect(passwordProblem('x'.repeat(100) + 'y'.repeat(29))).toBe('Use at most 128 characters.');
    expect(passwordProblem('x'.repeat(100) + 'y'.repeat(28))).toBeUndefined();
  });

  it('refuses common passwords, whatever the case', () => {
    expect(passwordProblem('qwerty123456')).toBe('That password is too common. Choose another.');
    expect(passwordProblem('QWERTY123456')).toBe('That password is too common. Choose another.');
  });

  it('refuses one repeated character', () => {
    expect(passwordProblem('aaaaaaaaaaaaaa')).toBe("Don't use one character repeated.");
    expect(passwordProblem('🚀'.repeat(12))).toBe("Don't use one character repeated.");
  });

  it('refuses passwords built from the email or the display name', () => {
    expect(passwordProblem('stellarnova2026!', { email: 'StellarNova@example.com' })).toBe(
      "Don't build the password from your email address.",
    );
    expect(passwordProblem('my name is Captain Vale', { displayName: 'captain vale' })).toBe(
      "Don't build the password from your display name.",
    );
    // Very short names aren't a reason to refuse.
    expect(passwordProblem('a long passphrase', { email: 'al@example.com' })).toBeUndefined();
  });
});
