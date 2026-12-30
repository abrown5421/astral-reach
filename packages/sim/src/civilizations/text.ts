// The text of NPC civilizations from Commanders (AR-0128, AR-0129; 0082 56d, 56e, 56g, 0035):
// written by template (templates/v6.ts) from seeded facts, with AI later (E33).
//
// - `npc-civilization-name`: a Breakaway's, Successor State's or Heir State's name, short and
//   inline. The template's seeded picks are the name; an Heir State's follows its heir faction.
// - `galaxy-history-entry`: one entry of the galaxy's history (a fall, a retirement, a breakaway),
//   long text opened from the history, naming the Commander by their display name.

import { z } from 'zod';
import type { GalaxyState } from '../galaxy/index.js';
import { INTERNAL_FACTION_TYPES, type InternalFactionType } from '../favor/holders.js';
import { textRequest, type InlineTexts } from '../text/requests.js';
import { defineTextType } from '../text/types.js';
import { gameDateAt } from '../time/index.js';
import type { HistoryKind, NpcCivilization, NpcCivilizationKind } from './schema.js';

const kindFlags = z.strictObject({
  breakaway: z.boolean(),
  successorState: z.boolean(),
  heirState: z.boolean(),
});
/** A faction type as a template fact key: `ari-loyalists` → `ariLoyalists`. */
const heirKey = (type: InternalFactionType) =>
  type.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
const heirFlags = z.strictObject(
  Object.fromEntries(INTERNAL_FACTION_TYPES.map((type) => [heirKey(type), z.boolean()])) as Record<
    string,
    z.ZodBoolean
  >,
);

const kindOf = (kind: NpcCivilizationKind) => ({
  breakaway: kind === 'breakaway',
  successorState: kind === 'successor-state',
  heirState: kind === 'heir-state',
});
const heirOf = (heir: InternalFactionType | undefined) =>
  Object.fromEntries(
    INTERNAL_FACTION_TYPES.map((type) => [heirKey(type), type === heir]),
  ) as Record<string, boolean>;

export const npcCivilizationName = defineTextType({
  id: 'npc-civilization-name',
  tier: 'event',
  delivery: 'short',
  maxLength: 60,
  // Written from what it is (and an Heir State's heir); the seeded picks are the name.
  facts: z.strictObject({ kind: kindFlags, heir: heirFlags }),
  examples: [
    { kind: kindOf('breakaway'), heir: heirOf(undefined) },
    { kind: kindOf('successor-state'), heir: heirOf(undefined) },
    ...INTERNAL_FACTION_TYPES.map((heir) => ({ kind: kindOf('heir-state'), heir: heirOf(heir) })),
  ],
});
export type NpcCivilizationNameFacts = z.infer<typeof npcCivilizationName.facts>;

/** A civilization's name facts. */
export function npcCivilizationNameFacts(civilization: NpcCivilization): NpcCivilizationNameFacts {
  return { kind: kindOf(civilization.kind), heir: heirOf(civilization.heir) };
}

/** Every view carries the names of the civilizations the `civilizations` part lists. */
export const npcCivilizationNameTexts: InlineTexts = (state, viewerId) =>
  Object.values(state.civilizations)
    .filter((c) => c.kind !== 'breakaway' || c.fromCommanderId === viewerId)
    .map((c) => textRequest(npcCivilizationName, c.id, npcCivilizationNameFacts(c)));

const historyFlags = (kind: HistoryKind) => ({
  fall: kind === 'fall',
  retirement: kind === 'retirement',
  breakaway: kind === 'breakaway',
});

export const galaxyHistoryEntry = defineTextType({
  id: 'galaxy-history-entry',
  tier: 'description',
  delivery: 'long',
  maxLength: 600,
  facts: z.strictObject({
    commanderName: z.string().min(1).max(100),
    kind: z.strictObject({ fall: z.boolean(), retirement: z.boolean(), breakaway: z.boolean() }),
    /** The game year it happened in. */
    year: z.number().int().min(1).max(100_000),
    /** For a retirement: the faction that inherited the civilization (AR-0129). */
    heir: heirFlags,
  }),
  playerText: { commanderName: 'display-name' },
  examples: [
    { commanderName: 'Iris Kess', kind: historyFlags('fall'), year: 12, heir: heirOf(undefined) },
    {
      commanderName: 'Vale',
      kind: historyFlags('breakaway'),
      year: 3,
      heir: heirOf(undefined),
    },
    ...INTERNAL_FACTION_TYPES.map((heir, i) => ({
      commanderName: 'Oren Hale',
      kind: historyFlags('retirement'),
      year: 20 + i,
      heir: heirOf(heir),
    })),
    {
      commanderName: 'N'.repeat(100),
      kind: historyFlags('fall'),
      year: 100_000,
      heir: heirOf(undefined),
    },
  ],
});
export type GalaxyHistoryEntryFacts = z.infer<typeof galaxyHistoryEntry.facts>;

/**
 * A history entry's facts, given its Commander's display name, or undefined if the galaxy has no
 * entry with that ID.
 */
export function galaxyHistoryEntryFacts(
  state: GalaxyState,
  entryId: string,
  commanderName: string,
): GalaxyHistoryEntryFacts | undefined {
  const entry = state.history.find((e) => e.id === entryId);
  if (entry === undefined) return undefined;
  const civilization = state.civilizations[entry.civilizationId];
  return {
    commanderName,
    kind: historyFlags(entry.kind),
    year: Math.max(1, gameDateAt(state.createdAt, entry.at).year),
    heir: heirOf(civilization?.heir),
  };
}
