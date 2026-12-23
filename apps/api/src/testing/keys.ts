// Signing keys for tests (AR-0025): a fresh Ed25519 key per test process, never a real one.

import { generateKeyPairSync } from 'node:crypto';
import type { Ed25519PrivateJwk, Ed25519PublicJwk } from '../auth/keys.js';
import type { Settings } from '../settings.js';

/** A new Ed25519 private key as a JWK with the given key ID. */
export function generateSigningJwk(kid: string): Ed25519PrivateJwk {
  const { privateKey } = generateKeyPairSync('ed25519');
  const jwk = privateKey.export({ format: 'jwk' });
  return { kty: 'OKP', crv: 'Ed25519', x: String(jwk.x), d: String(jwk.d), kid };
}

/** The public half of a key, as listed in ACCESS_TOKEN_PREVIOUS_KEYS. */
export function publicJwkOf(jwk: Ed25519PrivateJwk): Ed25519PublicJwk {
  return { kty: jwk.kty, crv: jwk.crv, x: jwk.x, kid: jwk.kid };
}

/** The access-token settings every test app uses. */
export const TEST_AUTH_SETTINGS: Pick<
  Settings,
  'accessTokenSigningKey' | 'accessTokenPreviousKeys' | 'termsVersion'
> = Object.freeze({
  accessTokenSigningKey: generateSigningJwk('test-key'),
  accessTokenPreviousKeys: [],
  // Test accounts record Terms version 'test', so they count as up to date.
  termsVersion: 'test',
});
