// Stored text records (AR-0066; 0093). Template text is never stored: it's rebuilt from facts, the
// subject's seed and the galaxy's pinned template version. A record keeps only what can't be
// rebuilt: when the text was first read, and AI work and AI text (E33). One record per text slot.
//
// The text service reads every slot of a request in one query and writes first reads in at most
// two batched writes, however many texts a view includes.

import { TEXT_DOCUMENT, type TextRecord, type TextSlotId } from '@astral-reach/sim';
import { defineCollection, type TypedCollection } from '../database/collection.js';

export const TEXTS = defineCollection({
  name: 'texts',
  schema: TEXT_DOCUMENT.current,
  documentType: TEXT_DOCUMENT,
  indexes: [{ name: 'galaxy_slot_unique', key: { galaxyId: 1, slot: 1 }, unique: true }],
});

export interface TextStore {
  /** The stored records for these slots of a galaxy, by slot ID (one query). */
  findMany(galaxyId: string, slots: readonly TextSlotId[]): Promise<Map<TextSlotId, TextRecord>>;
  /**
   * Records first reads: inserts each new record unless its slot already has one, and sets
   * `firstReadAt` on the listed slots whose record has none yet. A first read already recorded is
   * never moved.
   */
  recordFirstReads(
    galaxyId: string,
    reads: { readonly inserts: readonly TextRecord[]; readonly unread: readonly TextSlotId[] },
    now: number,
  ): Promise<void>;
  /**
   * Deletes every text record of a galaxy; returns how many. Only the dev tools call it, when they
   * replace a galaxy under the same ID (scenario load, reset), so the new one starts unread (AR-0375).
   */
  deleteGalaxy(galaxyId: string): Promise<number>;
}

export function createTextStore(collection: TypedCollection<TextRecord>): TextStore {
  return {
    async findMany(galaxyId, slots) {
      const found = new Map<TextSlotId, TextRecord>();
      if (slots.length === 0) return found;
      const records = await collection.find({ galaxyId, slot: { $in: [...slots] } });
      for (const record of records) found.set(record.slot, record);
      return found;
    },
    deleteGalaxy: (galaxyId) => collection.deleteMany({ galaxyId }),
    async recordFirstReads(galaxyId, { inserts, unread }, now) {
      await collection.insertManyIfAbsent(inserts, (record) => ({
        galaxyId: record.galaxyId,
        slot: record.slot,
      }));
      if (unread.length > 0) {
        await collection.setMany(
          { galaxyId, slot: { $in: [...unread] }, firstReadAt: null },
          { firstReadAt: now },
        );
      }
    },
  };
}
