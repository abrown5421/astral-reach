// Rate-limit counters (AR-0022). The API is stateless (architecture rule 4), so counters live in
// MongoDB, shared by every instance. Each counter covers one fixed window of one named limit for
// one subject (a hashed IP or account ID). Increments are atomic upserts; a TTL index on
// `expiresAt` deletes a counter once its window is over, so old windows clean themselves up.

import { z } from 'zod';
import { defineCollection, type TypedCollection } from '../database/collection.js';

export const RateLimitScopeSchema = z.enum(['ip', 'account', 'email']);
export type RateLimitScope = z.infer<typeof RateLimitScopeSchema>;

export const RateLimitCounterSchema = z.strictObject({
  schemaVersion: z.literal(1),
  /** `<limit>:<scope>:<subject hash>:<window start>`, unique. */
  key: z.string().min(1),
  limit: z.string().min(1),
  scope: RateLimitScopeSchema,
  /** The window's start, epoch ms. */
  windowStart: z.number().int().min(0),
  count: z.number().int().min(1),
  /** When the window ends; the TTL index deletes the counter after this. */
  expiresAt: z.date(),
});
export type RateLimitCounter = z.infer<typeof RateLimitCounterSchema>;

export const RATE_LIMITS = defineCollection({
  name: 'rate_limits',
  schema: RateLimitCounterSchema,
  indexes: [
    { name: 'key_unique', key: { key: 1 }, unique: true },
    { name: 'expires_ttl', key: { expiresAt: 1 }, expireAfterSeconds: 0 },
  ],
});

export interface RateLimitHit {
  readonly limit: string;
  readonly scope: RateLimitScope;
  /** Already hashed: raw IPs and account IDs are never stored. */
  readonly subject: string;
  readonly windowStart: number;
  readonly windowEnd: number;
}

export interface RateLimitStore {
  /** Counts one request against the window and returns the count including it. */
  hit(hit: RateLimitHit): Promise<number>;
}

export function createRateLimitStore(
  collection: TypedCollection<RateLimitCounter>,
): RateLimitStore {
  return {
    async hit({ limit, scope, subject, windowStart, windowEnd }) {
      const key = `${limit}:${scope}:${subject}:${windowStart}`;
      const counter = await collection.incrementOne(
        { key },
        { count: 1 },
        {
          schemaVersion: 1,
          key,
          limit,
          scope,
          windowStart,
          expiresAt: new Date(windowEnd),
        },
      );
      return counter.count;
    },
  };
}
