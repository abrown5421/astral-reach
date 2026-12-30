// The loyalist underground (AR-0123; 0079 63f, 0099 F5). After defection (E26) the A.R.I.
// Loyalists go underground: they keep their sabotage risk and shrink slowly (the favor year). The
// Commander can win them over (the favor year), suppress them, or purge them.
//
// - **Suppress:** a policy that halts sabotage, recorded as tyrannical conduct (E23 reads it).
// - **Purge:** only after defection, and only with explicit confirmation after a clear warning. It
//   is an Atrocity. In one event: every internal faction drops one tier (the one-tier cap holds),
//   the Guard excepted, which gains 3; every other holder who has met the Commander loses 20; the
//   Remembrance's rest point falls by 15 and the Colonists' by 10 for 90 game years. The
//   Loyalists are gone and sabotage ends for good. Population falls by the Loyalists' share, never
//   below the protected floor (E21 applies `purgePopulationLoss`), and A.R.I. answers with an
//   enforcement surge (E26 reads the event).

import { z } from 'zod';
import { defineCommand, reject, type EventInput } from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { gameYears, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { ATROCITY_EVENT } from './atrocities.js';
import {
  applyFavorChanges,
  factionInfluence,
  favorOf,
  refreshCollapse,
  shiftRestPoint,
  type FavorChange,
} from './change.js';
import { favorValue } from './fading.js';
import type { Atrocity, CommanderFavor, Underground } from './schema.js';
import { oneTierFloor } from './tiers.js';
import { ensureFavorYear, LOYALISTS } from './years.js';

/** Event: the Loyalists went underground after defection. */
export const UNDERGROUND_FORMED_EVENT = 'underground-formed';
/** Event: the Commander suppressed the underground (tyrannical conduct). */
export const UNDERGROUND_SUPPRESSED_EVENT = 'underground-suppressed';
/** Event: the Commander purged the underground (an Atrocity). */
export const UNDERGROUND_PURGED_EVENT = 'underground-purged';

/** The Commander's underground, or undefined before defection and after it ends. */
export function undergroundOf(state: GalaxyState, commanderId: string): Underground | undefined {
  return favorOf(state, commanderId).underground;
}

/** Whether the Loyalists' sabotage has stopped: suppressed, or purged for good. */
export function sabotageHalted(state: GalaxyState, commanderId: string): boolean {
  const favor = favorOf(state, commanderId);
  return favor.underground?.suppressedAt !== undefined || favor.purgedAt !== undefined;
}

function withFavor(state: GalaxyState, commanderId: string, favor: CommanderFavor): GalaxyState {
  return { ...state, favor: { ...state.favor, [commanderId]: favor } };
}

/**
 * The hook defection calls (E26): the Loyalists go underground with their full share. Nothing
 * changes if they are already underground, purged, or gone.
 */
export function goUnderground(
  state: GalaxyState,
  commanderId: string,
  now: number,
): { readonly state: GalaxyState; readonly events: readonly EventInput[] } {
  const favor = favorOf(state, commanderId);
  if (favor.underground !== undefined || favor.purgedAt !== undefined) {
    return { state, events: [] };
  }
  if (!Object.hasOwn(favor.holders, LOYALISTS)) return { state, events: [] };
  const formed = withFavor(state, commanderId, { ...favor, underground: { since: now, share: 1 } });
  return {
    // The favor year shrinks it and counts toward winning it over.
    state: ensureFavorYear(formed, commanderId, now),
    events: [{ kind: UNDERGROUND_FORMED_EVENT, commanderId, data: { holderId: LOYALISTS } }],
  };
}

/**
 * The people a purge kills (0079 63f): the Loyalists' share of the population, never taking it
 * below the protected floor (0065). E21 applies it to the population.
 */
export function purgePopulationLoss(
  population: number,
  loyalistShare: number,
  protectedFloor: number,
): number {
  const share = Math.min(1, Math.max(0, loyalistShare));
  return Math.max(0, Math.min(Math.floor(population * share), population - protectedFloor));
}

/** The warning a purge gives before it is confirmed: every cost, spelled out. */
export function purgeWarning(): string {
  const shifts = tuning.favor.purgeRestShifts.value;
  const years = Math.round(
    (tuning.favor.purgeRestShiftFor.value as number) / (gameYears(1) as number),
  );
  return [
    'Purging the underground is an Atrocity, kept in your history for good.',
    'Every faction of your people drops a tier, except the Guard, which approves slightly.',
    `The Remembrance and the Colonists will stay angrier for ${years} game years (rest points −${-shifts.remembrance} and −${-shifts.colonists}).`,
    `A.R.I. and every holder who has met you lose ${tuning.favor.atrocityLoss.value} favor.`,
    'A.R.I. answers with a surge of enforcement battalions.',
    'People die, as many as the underground’s share, never below the protected floor.',
    'It counts as tyrannical conduct. Sabotage and reports to A.R.I. end for good.',
    'Send the command again with "confirm": true to purge.',
  ].join(' ');
}

/** The sector a purge happens in: the Commander's arrival system's sector (home, for now). */
function homeSector(state: GalaxyState, commanderId: string): string {
  const arrival = state.commanders[commanderId]?.start?.arrivalSystemId;
  // Commanders placed without a start (tests, dev tools) have no sector of their own.
  return arrival?.split(':')[0] ?? 's-0-0';
}

/** `suppress-underground`: halts the underground's sabotage; tyrannical conduct (E23). */
export const suppressUnderground = defineCommand(
  'suppress-underground',
  {},
  (state, _command, { commanderId, now }) => {
    const favor = favorOf(state, commanderId);
    const underground = favor.underground;
    if (underground === undefined) {
      return reject(
        'NOT_ALLOWED',
        'There is no underground to suppress: the Loyalists are not hiding.',
      );
    }
    if (underground.suppressedAt !== undefined) {
      return reject('CONFLICT', 'The underground is already suppressed.');
    }
    return {
      state: withFavor(state, commanderId, {
        ...favor,
        underground: { ...underground, suppressedAt: now },
      }),
      events: [
        {
          kind: UNDERGROUND_SUPPRESSED_EVENT,
          data: { holderId: LOYALISTS, conduct: 'tyrannical' },
        },
      ],
    };
  },
);

/** `purge-underground`: the purge, with explicit confirmation (0079 63f). */
export const purgeUnderground = defineCommand(
  'purge-underground',
  { confirm: z.boolean().default(false) },
  (state, { confirm }, { commanderId, now }) => {
    const favor = favorOf(state, commanderId);
    if (favor.underground === undefined || !Object.hasOwn(favor.holders, LOYALISTS)) {
      return reject(
        'NOT_ALLOWED',
        'A purge is possible only after defection, against the loyalist underground.',
      );
    }
    if (!confirm) return reject('NOT_ALLOWED', purgeWarning());

    const share = factionInfluence(state, commanderId)[LOYALISTS] ?? 0;
    const guardGain = tuning.favor.purgeGuardGain.value;
    const loss = tuning.favor.atrocityLoss.value;
    const changes: FavorChange[] = [];
    for (const [holderId, record] of Object.entries(favor.holders)) {
      const value = favorValue(record, now);
      if (holderId === LOYALISTS) continue; // purged: gone below
      if (holderId === 'guard') changes.push({ holderId, delta: guardGain });
      else if (record.kind === 'internal-faction') {
        changes.push({ holderId, delta: oneTierFloor(value) - value });
      } else changes.push({ holderId, delta: -loss });
    }
    const changed = applyFavorChanges(state, commanderId, changes, {
      source: 'deliberate',
      reason: 'atrocity-purge',
      now,
    });

    let next = changed.state;
    const shiftFor = toRealMs(tuning.favor.purgeRestShiftFor.value);
    const shifts = tuning.favor.purgeRestShifts.value;
    for (const [holderId, by] of [
      ['remembrance', shifts.remembrance],
      ['colonists', shifts.colonists],
    ] as const) {
      if (Object.hasOwn(favorOf(next, commanderId).holders, holderId)) {
        next = shiftRestPoint(next, commanderId, holderId, { by, until: now + shiftFor }, now);
      }
    }

    const after = favorOf(next, commanderId);
    const atrocity: Atrocity = {
      kind: 'purge',
      victim: LOYALISTS,
      at: now,
      sectorId: homeSector(state, commanderId),
    };
    const purged: CommanderFavor = {
      ...after,
      holders: Object.fromEntries(Object.entries(after.holders).filter(([id]) => id !== LOYALISTS)),
      atrocities: [...(after.atrocities ?? []), atrocity],
      purgedAt: now,
    };
    delete purged.underground;
    next = withFavor(next, commanderId, purged);
    // The Loyalists' removal moves combined favor: the collapse stage follows (AR-0126).
    const collapse = refreshCollapse(next, commanderId, now);
    // Its own checks for severe events stop with it: the timer finds no Loyalists.
    return {
      state: collapse.state,
      events: [
        {
          kind: ATROCITY_EVENT,
          data: { kind: 'purge', victim: LOYALISTS, sectorId: atrocity.sectorId, count: 1 },
        },
        {
          kind: UNDERGROUND_PURGED_EVENT,
          data: { holderId: LOYALISTS, loyalistShare: share, ariEnforcementSurge: true },
        },
        ...changed.events,
        ...collapse.events,
      ],
    };
  },
);

/** The favor commands. */
export const FAVOR_COMMANDS = [suppressUnderground, purgeUnderground] as const;
