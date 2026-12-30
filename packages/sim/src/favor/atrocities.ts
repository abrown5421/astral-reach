// Atrocities (AR-0124; 0063 k4, 0079 63f, 0099 F3, F5): a traced pathogen attack, the extermination
// of a species or a conquered population, or the purge of the loyalist underground. Each costs
// huge favor with the victim and reaches everyone who learns of it.
//
// - The victim goes to Hated; every other holder who learns of it loses 20 (0099 F5).
// - Who learns: every holder that has met the Commander, plus every holder in the same sector,
//   because news of Atrocities spreads (0099 F3). Holders there the Commander hasn't met yet take
//   the loss when they meet (E13 calls `atrocityLossAtContact`).
// - Exterminating a species is two Atrocities (0063 k5). One deed is one event, so internal
//   factions still drop at most one tier (0062 92g).
// - The record stays for good: the Chronicle, history and Conduct (E23) read it, and it is public
//   to every Commander who has detected the perpetrator (design rule 2).

import { z } from 'zod';
import type { EventInput } from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { tuning } from '../tuning/index.js';
import { viewPart, type ViewPart } from '../views/index.js';
import { applyFavorChanges, favorOf, type FavorChange } from './change.js';
import { favorValue } from './fading.js';
import {
  AtrocitySchema,
  type Atrocity,
  type AtrocityKind,
  type CommanderFavor,
  type FavorRecord,
  type FavorSource,
} from './schema.js';

/** Event: the Commander committed an Atrocity. */
export const ATROCITY_EVENT = 'atrocity-committed';

/** The Commander's Atrocities, oldest first: for Conduct (E23), the Chronicle and history. */
export function atrocitiesOf(state: GalaxyState, commanderId: string): readonly Atrocity[] {
  return favorOf(state, commanderId).atrocities ?? [];
}

export interface AtrocityCommitted {
  readonly state: GalaxyState;
  readonly events: readonly EventInput[];
  /** The records added: two for exterminating a species. */
  readonly atrocities: readonly Atrocity[];
}

/**
 * Records an Atrocity by the Commander and applies its favor losses as one event: the victim to
 * Hated, every other holder who learns of it −20 per Atrocity (the one-tier cap still holds for
 * internal factions).
 */
export function commitAtrocity(
  state: GalaxyState,
  commanderId: string,
  atrocity: { readonly kind: AtrocityKind; readonly victim: string; readonly sectorId: string },
  options: { readonly now: number; readonly source?: FavorSource },
): AtrocityCommitted {
  const { now } = options;
  const record: Atrocity = { ...atrocity, at: now };
  // Exterminating a species adds a second Atrocity (0063 k5).
  const records = atrocity.kind === 'species-extermination' ? [record, record] : [record];
  const loss = tuning.favor.atrocityLoss.value * records.length;

  const holders = favorOf(state, commanderId).holders;
  const changes: FavorChange[] = [];
  for (const [holderId, held] of Object.entries(holders) as [string, FavorRecord][]) {
    if (holderId === atrocity.victim) {
      // The victim goes to Hated: to the bottom of the scale (capped for internal factions).
      changes.push({ holderId, delta: -favorValue(held, now) });
    } else {
      // Every holder that has met the Commander learns of it. Holders in the sector the
      // Commander hasn't met take it at first contact (atrocityLossAtContact).
      changes.push({ holderId, delta: -loss });
    }
  }

  const changed = applyFavorChanges(state, commanderId, changes, {
    source: options.source ?? 'deliberate',
    reason: `atrocity-${atrocity.kind}`,
    now,
  });
  const favor = changed.state.favor[commanderId] as CommanderFavor;
  const next: GalaxyState = {
    ...changed.state,
    favor: {
      ...changed.state.favor,
      [commanderId]: { ...favor, atrocities: [...(favor.atrocities ?? []), ...records] },
    },
  };
  return {
    state: next,
    events: [
      {
        kind: ATROCITY_EVENT,
        commanderId,
        data: {
          kind: atrocity.kind,
          victim: atrocity.victim,
          sectorId: atrocity.sectorId,
          count: records.length,
        },
      },
      ...changed.events,
    ],
    atrocities: records,
  };
}

/**
 * What a holder in `sectorId` already holds against the Commander when they first meet (E13): 20
 * per Atrocity the Commander committed in that sector, none against its own victims (who are
 * Hated already, or gone).
 */
export function atrocityLossAtContact(
  state: GalaxyState,
  commanderId: string,
  holderId: string,
  sectorId: string,
): number {
  const count = atrocitiesOf(state, commanderId).filter(
    (a) => a.sectorId === sectorId && a.victim !== holderId,
  ).length;
  return count * tuning.favor.atrocityLoss.value;
}

/** The Commanders a viewer has detected (E24 fills this in, as for milestones). */
export type AtrocityDetection = (state: GalaxyState, viewerId: string) => readonly string[];

/** The `atrocities` view part: the viewer's own, and those of Commanders they detected. */
export const AtrocitiesPartSchema = z.strictObject({
  own: z.array(AtrocitySchema),
  known: z.array(z.strictObject({ commanderId: z.string(), atrocities: z.array(AtrocitySchema) })),
});
export type AtrocitiesPart = z.infer<typeof AtrocitiesPartSchema>;

/** The `atrocities` view part for a detection provider: never anyone undetected. */
export function atrocitiesPart(
  detection: AtrocityDetection,
): ViewPart<typeof AtrocitiesPartSchema> {
  return viewPart(AtrocitiesPartSchema, (state, viewerId) => {
    const detected = new Set(detection(state, viewerId));
    const known = Object.keys(state.commanders)
      .filter((id) => id !== viewerId && detected.has(id))
      .sort()
      .map((commanderId) => ({ commanderId, atrocities: [...atrocitiesOf(state, commanderId)] }))
      .filter((k) => k.atrocities.length > 0);
    return { own: [...atrocitiesOf(state, viewerId)], known };
  });
}
