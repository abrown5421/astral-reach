// NPC civilizations born from Commanders' civilizations (AR-0128, AR-0129; 0082 56d, 56e, 56g):
// Breakaways, Successor States and Heir States, and the galaxy's history of falls, retirements and
// breakaways. They live on as living NPC civilizations; their behavior is E27.

import { z } from 'zod';
import { INTERNAL_FACTION_TYPES } from '../favor/holders.js';
import { RealTimestampSchema } from '../time/index.js';

/** The kinds of NPC civilization a Commander's civilization can become, or lose a part to. */
export const NPC_CIVILIZATION_KINDS = ['breakaway', 'successor-state', 'heir-state'] as const;
export const NpcCivilizationKindSchema = z.enum(NPC_CIVILIZATION_KINDS);
export type NpcCivilizationKind = z.infer<typeof NpcCivilizationKindSchema>;

/** An NPC civilization's ID: `civilization-<n>`. It is also its favor holder ID. */
export const NpcCivilizationIdSchema = z.string().regex(/^civilization-\d+$/);

/** An NPC civilization that came from a Commander's civilization. */
export const NpcCivilizationSchema = z.strictObject({
  id: NpcCivilizationIdSchema,
  kind: NpcCivilizationKindSchema,
  formedAt: RealTimestampSchema,
  /** The Commander whose civilization it came from. */
  fromCommanderId: z.string().min(1),
  /** The holdings it took (E21); none before holdings exist. */
  holdingIds: z.array(z.string().min(1)),
  /** An Heir State's inheriting internal faction (AR-0129). */
  heir: z.enum(INTERNAL_FACTION_TYPES).optional(),
  /** When a Breakaway came back (Reintegration or conquest); it then is a conquered people. */
  endedAt: RealTimestampSchema.optional(),
  endedBy: z.enum(['reintegration', 'conquest']).optional(),
});
export type NpcCivilization = z.infer<typeof NpcCivilizationSchema>;

/** What a galaxy history entry records. */
export const HISTORY_KINDS = ['fall', 'retirement', 'breakaway'] as const;
export const HistoryKindSchema = z.enum(HISTORY_KINDS);
export type HistoryKind = z.infer<typeof HistoryKindSchema>;

/** One entry in the galaxy's history: public, kept for good. Its text is written lazily. */
export const HistoryEntrySchema = z.strictObject({
  id: z.string().regex(/^history-\d+$/),
  at: RealTimestampSchema,
  kind: HistoryKindSchema,
  commanderId: z.string().min(1),
  civilizationId: NpcCivilizationIdSchema,
});
export type HistoryEntry = z.infer<typeof HistoryEntrySchema>;

/** How a Commander's civilization ended (AR-0128, AR-0129): their game is over. */
export const CommanderEndSchema = z.strictObject({
  at: RealTimestampSchema,
  fate: z.enum(['fallen', 'retired']),
  /** The Successor or Heir State it became. */
  civilizationId: NpcCivilizationIdSchema,
});
export type CommanderEnd = z.infer<typeof CommanderEndSchema>;
