// Refresh tokens (AR-0026, 0053): long-lived, random, rotated on every use, and stored only as a
// SHA-256 hash so they can be revoked (sign-out, password change, ban, deletion). A raw token is
// never stored or logged; lookups hash what the cookie carried.
//
// Tokens from one sign-in share a family. Refreshing marks the presented token used and issues
// the next one in its family. Presenting a used or revoked token again means someone else may
// hold a copy, so the whole family is revoked (reuse detection). Used tokens stay until they
// expire for that check; a TTL index on `expiresAt` then deletes them. Nothing is kept in memory
// (architecture rule 4).

import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { AccountIdSchema, RealTimestampSchema, tuning } from '@astral-reach/sim';
import { z } from 'zod';
import { defineCollection, type TypedCollection } from '../database/collection.js';

export const RevokedReasonSchema = z.enum([
  'reuse-detected',
  'signed-out',
  'signed-out-everywhere',
  'account',
  // The password was reset (AR-0030): every session ends.
  'password-reset',
  // The player changed the password while signed in (AR-0033): every other session ends.
  'password-changed',
  // The player deleted the account, or an admin closed it (AR-0037).
  'account-deleted',
  'account-closed',
]);
export type RevokedReason = z.infer<typeof RevokedReasonSchema>;

export const RefreshTokenSchema = z.strictObject({
  schemaVersion: z.literal(1),
  /** SHA-256 of the raw token, hex. The raw token itself is never stored. */
  tokenHash: z.string().regex(/^[0-9a-f]{64}$/),
  accountId: AccountIdSchema,
  /** Shared by every token descended from one sign-in. */
  familyId: z.string().regex(/^family-[0-9a-f]{32}$/),
  /** A short description of the device or browser, for a future "your sessions" list. */
  deviceLabel: z.string().max(100),
  createdAt: RealTimestampSchema,
  /** When it stops working; the TTL index deletes it after this. */
  expiresAt: z.date(),
  /** Set when it's exchanged for the next token; it can't be used again. */
  usedAt: RealTimestampSchema.nullable(),
  revokedAt: RealTimestampSchema.nullable(),
  revokedReason: RevokedReasonSchema.nullable(),
});
export type RefreshToken = z.infer<typeof RefreshTokenSchema>;

export const REFRESH_TOKENS = defineCollection({
  name: 'refresh_tokens',
  schema: RefreshTokenSchema,
  indexes: [
    { name: 'tokenHash_unique', key: { tokenHash: 1 }, unique: true },
    { name: 'accountId', key: { accountId: 1 } },
    { name: 'familyId', key: { familyId: 1 } },
    { name: 'expires_ttl', key: { expiresAt: 1 }, expireAfterSeconds: 0 },
  ],
});

/** SHA-256 of a raw token. Tokens are 256 random bits, so a fast hash is enough. */
export function hashRefreshToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

/** A new raw token: 32 random bytes, base64url. */
function newRawToken(): string {
  return randomBytes(32).toString('base64url');
}

function newFamilyId(): string {
  return `family-${randomUUID().replaceAll('-', '')}`;
}

/** A device label from free text (usually the User-Agent): printable, trimmed, at most 100 characters. */
export function deviceLabelFrom(text: string | undefined): string {
  const cleaned = (text ?? '').replace(/[^\x20-\x7e]/g, '').trim();
  return (cleaned === '' ? 'Unknown device' : cleaned).slice(0, 100);
}

export interface IssuedRefreshToken {
  /** The raw token, for the cookie. Never store or log it. */
  readonly token: string;
  readonly record: RefreshToken;
}

export type RefreshFailure = 'INVALID' | 'EXPIRED' | 'REUSED';

export type RotateResult =
  | { readonly ok: true; readonly issued: IssuedRefreshToken }
  | { readonly ok: false; readonly reason: RefreshFailure; readonly accountId?: string };

export interface RefreshTokenStore {
  /** Starts a new family (a sign-in). */
  issue(accountId: string, deviceLabel: string, now: number): Promise<IssuedRefreshToken>;
  /**
   * Exchanges a token for the next one in its family. A used or revoked token revokes the whole
   * family and returns REUSED.
   */
  rotate(raw: string, now: number): Promise<RotateResult>;
  /** Revokes one token (sign-out). Returns its account, or undefined if it wasn't found or already revoked. */
  revoke(raw: string, reason: RevokedReason, now: number): Promise<string | undefined>;
  /** Revokes a whole family. */
  revokeFamily(familyId: string, reason: RevokedReason, now: number): Promise<number>;
  /**
   * Revokes every token of an account: sign-out everywhere, and the helper for password changes,
   * resets, bans and deletion. Returns how many were revoked.
   */
  revokeAccount(accountId: string, reason: RevokedReason, now: number): Promise<number>;
}

export function createRefreshTokenStore(
  collection: TypedCollection<RefreshToken>,
): RefreshTokenStore {
  const lifetime = () => tuning.engine.refreshTokenLifetime.value;

  async function insert(
    accountId: string,
    familyId: string,
    deviceLabel: string,
    now: number,
  ): Promise<IssuedRefreshToken> {
    const token = newRawToken();
    const record: RefreshToken = {
      schemaVersion: 1,
      tokenHash: hashRefreshToken(token),
      accountId,
      familyId,
      deviceLabel: deviceLabelFrom(deviceLabel),
      createdAt: now,
      expiresAt: new Date(now + lifetime()),
      usedAt: null,
      revokedAt: null,
      revokedReason: null,
    };
    await collection.insertOne(record);
    return { token, record };
  }

  const revokeFamily: RefreshTokenStore['revokeFamily'] = (familyId, reason, now) =>
    collection.setMany({ familyId, revokedAt: null }, { revokedAt: now, revokedReason: reason });

  return {
    issue: (accountId, deviceLabel, now) => insert(accountId, newFamilyId(), deviceLabel, now),

    async rotate(raw, now) {
      const tokenHash = hashRefreshToken(raw);
      // Atomically claim the token: only one request can mark it used.
      const claimed = await collection.setOne(
        { tokenHash, usedAt: null, revokedAt: null, expiresAt: { $gt: new Date(now) } },
        { usedAt: now },
      );
      if (claimed !== null) {
        const next = await insert(claimed.accountId, claimed.familyId, claimed.deviceLabel, now);
        return { ok: true, issued: next };
      }
      const existing = await collection.findOne({ tokenHash });
      if (existing === null) return { ok: false, reason: 'INVALID' };
      if (existing.usedAt !== null || existing.revokedAt !== null) {
        await revokeFamily(existing.familyId, 'reuse-detected', now);
        return { ok: false, reason: 'REUSED', accountId: existing.accountId };
      }
      return { ok: false, reason: 'EXPIRED', accountId: existing.accountId };
    },

    async revoke(raw, reason, now) {
      const revoked = await collection.setOne(
        { tokenHash: hashRefreshToken(raw), revokedAt: null },
        { revokedAt: now, revokedReason: reason },
      );
      return revoked?.accountId;
    },

    revokeFamily,

    revokeAccount: (accountId, reason, now) =>
      collection.setMany({ accountId, revokedAt: null }, { revokedAt: now, revokedReason: reason }),
  };
}
