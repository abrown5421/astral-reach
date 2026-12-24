// The dev clock offset (AR-0040, 0051): one stored number for the whole local or test database,
// added to server time on every request in local and test builds. It only grows, until a reset.
// The collection exists only where dev tools can.

import { z } from 'zod';
import { defineCollection, type TypedCollection } from '../database/collection.js';

const KEY = 'dev-clock';

export const DevClockSchema = z.strictObject({
  schemaVersion: z.literal(1),
  key: z.literal(KEY),
  /** Milliseconds added to server time; zero or more. */
  offset: z.number().int().nonnegative(),
});
export type DevClock = z.infer<typeof DevClockSchema>;

export const DEV_CLOCK = defineCollection({
  name: 'dev_clock',
  schema: DevClockSchema,
  indexes: [{ name: 'key_unique', key: { key: 1 }, unique: true }],
});

export interface DevClockStore {
  /** The current offset (0 if none was ever set). */
  read(): Promise<number>;
  /** Adds `ms` (a whole number above zero) atomically and returns the new offset. */
  skip(ms: number): Promise<number>;
  /** Sets the offset back to zero. */
  reset(): Promise<void>;
}

export function createDevClockStore(collection: TypedCollection<DevClock>): DevClockStore {
  return {
    async read() {
      return (await collection.findOne({ key: KEY }))?.offset ?? 0;
    },
    async skip(ms) {
      if (!Number.isSafeInteger(ms) || ms <= 0)
        throw new Error(`A skip is whole ms above zero; got ${ms}.`);
      const clock = await collection.incrementOne(
        { key: KEY },
        { offset: ms },
        { schemaVersion: 1, key: KEY },
      );
      return clock.offset;
    },
    async reset() {
      await collection.replaceOne(
        { key: KEY },
        { schemaVersion: 1, key: KEY, offset: 0 },
        { upsert: true },
      );
    },
  };
}
