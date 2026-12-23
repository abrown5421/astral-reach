// Access-token signing keys (AR-0025): Ed25519 keys as JSON Web Keys, read from settings. The
// private key signs; its public half, plus any previous public keys kept during a rotation, verify.
// `npm run auth:keygen` makes a new key. Keys never appear in logs or settings errors.

import { createPrivateKey, createPublicKey, type KeyObject } from 'node:crypto';
import { z } from 'zod';

const Base64UrlSchema = z.string().regex(/^[A-Za-z0-9_-]+$/);
/** A key ID: names the key in each token's header, so rotation can keep old keys verifying. */
export const KeyIdSchema = z.string().regex(/^[A-Za-z0-9._-]{1,64}$/, 'Must be a short key ID.');

export const Ed25519PublicJwkSchema = z.object({
  kty: z.literal('OKP'),
  crv: z.literal('Ed25519'),
  x: Base64UrlSchema,
  kid: KeyIdSchema,
});
export type Ed25519PublicJwk = z.infer<typeof Ed25519PublicJwkSchema>;

export const Ed25519PrivateJwkSchema = Ed25519PublicJwkSchema.extend({ d: Base64UrlSchema });
export type Ed25519PrivateJwk = z.infer<typeof Ed25519PrivateJwkSchema>;

/** Parses a JSON setting without ever echoing its text in an error. */
export function jsonSetting<S extends z.ZodType>(schema: S, what: string) {
  return z
    .string()
    .transform((text, ctx) => {
      try {
        return JSON.parse(text) as unknown;
      } catch {
        ctx.addIssue({ code: 'custom', message: `Must be ${what} as JSON.` });
        return z.NEVER;
      }
    })
    .pipe(schema);
}

export interface SigningKeys {
  readonly signingKeyId: string;
  readonly privateKey: KeyObject;
  /** Public keys by key ID: the signing key's own, then any previous ones. */
  readonly publicKeys: ReadonlyMap<string, KeyObject>;
}

/** Turns the settings' JWKs into key objects. Throws if a key doesn't match its curve. */
export function signingKeys(
  signing: Ed25519PrivateJwk,
  previous: readonly Ed25519PublicJwk[],
): SigningKeys {
  const privateKey = createPrivateKey({ key: { ...signing }, format: 'jwk' });
  const publicKeys = new Map<string, KeyObject>([[signing.kid, createPublicKey(privateKey)]]);
  for (const key of previous) {
    if (publicKeys.has(key.kid)) throw new Error(`Key ID "${key.kid}" is listed twice.`);
    publicKeys.set(key.kid, createPublicKey({ key: { ...key }, format: 'jwk' }));
  }
  return { signingKeyId: signing.kid, privateKey, publicKeys };
}
