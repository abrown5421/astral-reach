// Email tokens (AR-0029, AR-0030): the random, single-use tokens that email links carry, for
// verifying an email address and for resetting a password. Only a SHA-256 hash is stored; the raw
// token exists in the email alone. Each expires (the purpose's engine setting) and a TTL index then
// deletes it. Using one marks it used atomically, so two clicks can't both succeed. Issuing a new
// token for a purpose retires the account's earlier unused ones.

import { createHash, randomBytes } from 'node:crypto';
import { AccountIdSchema, RealTimestampSchema } from '@astral-reach/sim';
import { z } from 'zod';
import { defineCollection, type TypedCollection } from '../database/collection.js';

export const EmailTokenPurposeSchema = z.enum(['verify-email', 'password-reset']);
export type EmailTokenPurpose = z.infer<typeof EmailTokenPurposeSchema>;

export const EmailTokenSchema = z.strictObject({
  schemaVersion: z.literal(1),
  /** SHA-256 of the raw token, hex. */
  tokenHash: z.string().regex(/^[0-9a-f]{64}$/),
  purpose: EmailTokenPurposeSchema,
  accountId: AccountIdSchema,
  /** The address the link was sent to; a verification only counts if it's still the account's. */
  email: z.string().min(3).max(254),
  createdAt: RealTimestampSchema,
  /** When it stops working; the TTL index deletes it after this. */
  expiresAt: z.date(),
  /** Set when it's used or replaced by a newer one; it can't be used again. */
  usedAt: RealTimestampSchema.nullable(),
});
export type EmailToken = z.infer<typeof EmailTokenSchema>;

export const EMAIL_TOKENS = defineCollection({
  name: 'email_tokens',
  schema: EmailTokenSchema,
  indexes: [
    { name: 'tokenHash_unique', key: { tokenHash: 1 }, unique: true },
    { name: 'account_purpose', key: { accountId: 1, purpose: 1 } },
    { name: 'expires_ttl', key: { expiresAt: 1 }, expireAfterSeconds: 0 },
  ],
});

export function hashEmailToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

export type ConsumeResult =
  | { readonly ok: true; readonly record: EmailToken }
  | { readonly ok: false; readonly reason: 'INVALID' | 'EXPIRED' };

export interface EmailTokenStore {
  /** A new token for `purpose`; earlier unused ones for the same account and purpose stop working. */
  issue(
    purpose: EmailTokenPurpose,
    accountId: string,
    email: string,
    lifetimeMs: number,
    now: number,
  ): Promise<{ readonly token: string; readonly record: EmailToken }>;
  /** Uses a token once. INVALID if unknown, used or for another purpose; EXPIRED if too late. */
  consume(purpose: EmailTokenPurpose, raw: string, now: number): Promise<ConsumeResult>;
  /**
   * The token's record if it could be used now, without using it: to check a reset's new password
   * before spending the link on it.
   */
  peek(purpose: EmailTokenPurpose, raw: string, now: number): Promise<ConsumeResult>;
  /** Retires every unused token of an account for `purpose`. Returns how many. */
  retireAll(purpose: EmailTokenPurpose, accountId: string, now: number): Promise<number>;
}

export function createEmailTokenStore(collection: TypedCollection<EmailToken>): EmailTokenStore {
  const retireAll: EmailTokenStore['retireAll'] = (purpose, accountId, now) =>
    collection.setMany({ accountId, purpose, usedAt: null }, { usedAt: now });

  return {
    retireAll,
    async issue(purpose, accountId, email, lifetimeMs, now) {
      await retireAll(purpose, accountId, now);
      const token = randomBytes(32).toString('base64url');
      const record: EmailToken = {
        schemaVersion: 1,
        tokenHash: hashEmailToken(token),
        purpose,
        accountId,
        email,
        createdAt: now,
        expiresAt: new Date(now + lifetimeMs),
        usedAt: null,
      };
      await collection.insertOne(record);
      return { token, record };
    },
    async peek(purpose, raw, now) {
      const record = await collection.findOne({ tokenHash: hashEmailToken(raw), purpose });
      if (record === null || record.usedAt !== null) return { ok: false, reason: 'INVALID' };
      if (record.expiresAt.getTime() <= now) return { ok: false, reason: 'EXPIRED' };
      return { ok: true, record };
    },
    async consume(purpose, raw, now) {
      const tokenHash = hashEmailToken(raw);
      const claimed = await collection.setOne(
        { tokenHash, purpose, usedAt: null, expiresAt: { $gt: new Date(now) } },
        { usedAt: now },
      );
      if (claimed !== null) return { ok: true, record: claimed };
      const existing = await collection.findOne({ tokenHash, purpose });
      const expired = existing !== null && existing.usedAt === null;
      return { ok: false, reason: expired ? 'EXPIRED' : 'INVALID' };
    },
  };
}
