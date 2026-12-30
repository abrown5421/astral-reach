// The favor view part (AR-0118): the viewing Commander's favor with each holder, as a value and a
// tier, their people's combined favor, and the favor log. Only the Commander's own favor is shown.
// For the faction panel (AR-0130; 0079 63h) each holder also says where fading takes it (its rest
// point and trend) and, for an internal faction, the trouble it causes now.

import { z } from 'zod';
import { RealTimestampSchema } from '../time/index.js';
import { viewPart } from '../views/index.js';
import { factionInfluence, favorOf, peopleFavor } from './change.js';
import { favorValue, restPointAt } from './fading.js';
import { INTERNAL_FACTION_TYPES, internalFactionType } from './holders.js';
import { recoveryOptions, RecoveryOptionSchema } from './recovery.js';
import {
  FavorHolderIdSchema,
  FavorHolderKindSchema,
  FavorLogEntrySchema,
  CollapseSchema,
  UndergroundSchema,
  type FavorRecord,
} from './schema.js';
import { favorTier, FavorTierSchema, FavorValueSchema } from './tiers.js';
import { FACTION_TROUBLE, SEVERE_EVENTS, TROUBLE_AREAS, troubleModifier } from './trouble.js';

/** Which way fading moves a holder's favor now (AR-0130). */
export const FAVOR_TRENDS = ['rising', 'falling', 'steady'] as const;
export type FavorTrend = (typeof FAVOR_TRENDS)[number];

/** Closer than this to the rest point, favor counts as steady. */
const STEADY_WITHIN = 0.5;

/** The direction fading takes `value` toward `restPoint` (steady if it doesn't fade). */
export function favorTrend(value: number, restPoint: number | null): FavorTrend {
  if (restPoint === null || Math.abs(restPoint - value) < STEADY_WITHIN) return 'steady';
  return restPoint > value ? 'rising' : 'falling';
}

const HolderTroubleSchema = z.strictObject({
  area: z.enum(TROUBLE_AREAS),
  /** 0–1: 0.25 is a 25% effect in the area. */
  strength: z.number().min(0).max(1),
  /** The severe event it risks at Hated, or null. */
  severe: z.enum(SEVERE_EVENTS).nullable(),
});

const HolderSchema = z.strictObject({
  holderId: FavorHolderIdSchema,
  kind: FavorHolderKindSchema,
  value: FavorValueSchema,
  tier: FavorTierSchema,
  /** An internal faction's influence as a percentage (0079 63c); null for other holders. */
  influence: z.number().min(0).max(100).nullable(),
  /** When the value was last set. */
  setAt: RealTimestampSchema,
  /** Where fading takes the value (0099 F2), or null if it doesn't fade (A.R.I. after defection). */
  restPoint: FavorValueSchema.nullable(),
  trend: z.enum(FAVOR_TRENDS),
  /** The trouble an internal faction causes now (0079 63d), or null. */
  trouble: HolderTroubleSchema.nullable(),
});

/** The `favor` view part. */
export const FavorPartSchema = z.strictObject({
  /** Internal factions first (in 0079's order), then A.R.I., then the rest by ID. */
  holders: z.array(HolderSchema),
  /** Your people's combined favor, or null before they have internal factions. */
  combined: z.strictObject({ value: FavorValueSchema, tier: FavorTierSchema }).nullable(),
  /** The latest changes, newest last. */
  log: z.array(FavorLogEntrySchema),
  /** The loyalist underground after defection (AR-0123), or null. */
  underground: UndergroundSchema.nullable(),
  /** When the Commander purged the underground, or null. */
  purgedAt: RealTimestampSchema.nullable(),
  /** The collapse stage, Crisis and fall (AR-0126), or null above Unfriendly. */
  collapse: CollapseSchema.nullable(),
  /** The recovery actions offered while there is trouble (AR-0127), with their effects. */
  recovery: z.array(RecoveryOptionSchema),
});
export type FavorPart = z.infer<typeof FavorPartSchema>;

const KIND_ORDER = { 'internal-faction': 0, ari: 1, enclave: 2, 'npc-faction': 3 } as const;

const factionOrder = (id: string) => {
  const type = internalFactionType(id);
  return type === null ? 0 : INTERNAL_FACTION_TYPES.indexOf(type);
};

/** The trouble an internal faction causes now, as its area's modifier counts it. */
function troubleOf(
  state: Parameters<typeof favorOf>[0],
  commanderId: string,
  holderId: string,
  now: number,
): z.infer<typeof HolderTroubleSchema> | null {
  const type = internalFactionType(holderId);
  if (type === null) return null;
  const { area, severe } = FACTION_TROUBLE[type];
  const cause = troubleModifier(state, commanderId, area, now).causes.find(
    (c) => c.holderId === holderId,
  );
  return cause === undefined ? null : { area, strength: cause.strength, severe };
}

/** Builds the `favor` view part for a Commander at `now`. */
export function favorPart(state: Parameters<typeof favorOf>[0], commanderId: string, now: number) {
  const { holders, log, underground, purgedAt, collapse } = favorOf(state, commanderId);
  const influence = factionInfluence(state, commanderId);
  const listed = Object.entries(holders)
    .map(([holderId, record]: [string, FavorRecord]) => {
      const value = favorValue(record, now);
      const share = influence[holderId];
      const restPoint = restPointAt(record, now);
      return {
        holderId,
        kind: record.kind,
        value,
        tier: favorTier(value),
        influence: share === undefined ? null : Math.min(100, share * 100),
        setAt: record.setAt,
        restPoint,
        trend: favorTrend(value, restPoint),
        trouble: troubleOf(state, commanderId, holderId, now),
      };
    })
    .sort(
      (a, b) =>
        KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
        factionOrder(a.holderId) - factionOrder(b.holderId) ||
        a.holderId.localeCompare(b.holderId),
    );
  const combined = peopleFavor(state, commanderId, now);
  return {
    holders: listed,
    combined: combined === null ? null : { value: combined, tier: favorTier(combined) },
    log,
    underground: underground ?? null,
    purgedAt: purgedAt ?? null,
    collapse: collapse ?? null,
    recovery: recoveryOptions(state, commanderId, now),
  };
}

export const FAVOR_VIEW_PART = viewPart(FavorPartSchema, favorPart);
