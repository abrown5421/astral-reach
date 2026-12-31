// Starting state (AR-0092): what a new Commander starts with is built from registered parts. Each
// game system that gives a Commander something to start with (departments in E10, inventory in
// E16, …) registers a part that adds its initial state. Every part gets its own random stream from
// the Commander's seed (AR-0002), so starting rolls are seeded, and adding a part never shifts the
// rolls of the others.
//
// Parts must keep the arrival guarantees in mind (AR-0077); E35's solvability tests check the
// combination.

import { DEPARTMENTS_PART } from '../departments/part.js';
import { FAVOR_PART } from '../favor/part.js';
import type { CommanderId, CommanderStart, GalaxyState } from '../galaxy/index.js';
import { ensureNeglectWatch } from '../neglect/index.js';
import { NUTRILLIUM_PART } from '../nutrillium/part.js';
import type { Rng } from '../rng/index.js';
import { MANIFEST_PART } from '../survival/part.js';

/** What a starting part is given for the Commander being added. */
export interface StartingContext {
  readonly commanderId: CommanderId;
  /** The owning account, or null for Commanders placed by dev tools and scenarios. */
  readonly accountId: string | null;
  /** The starting region, or null for Commanders placed by dev tools and scenarios. */
  readonly start: CommanderStart | null;
  /** Server time (epoch ms). */
  readonly now: number;
  /** This part's own random stream, from the Commander's seed. */
  readonly rng: Rng;
}

/** One system's contribution to a new Commander: a pure function of the state. */
export interface StartingPart {
  /** Lowercase words joined by hyphens; also names the part's random stream. */
  readonly id: string;
  readonly apply: (state: GalaxyState, context: StartingContext) => GalaxyState;
}

/** The starting parts, in the order they run. */
export interface StartingParts {
  readonly parts: readonly StartingPart[];
}

const PART_ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/**
 * The Commander's own record: the minimal part, always first, so the parts after it can rely on
 * the Commander being in the galaxy.
 */
export const COMMANDER_RECORD_PART: StartingPart = {
  id: 'commander-record',
  apply: (state, { commanderId, accountId, start, now }) => ({
    ...state,
    commanders: {
      ...state.commanders,
      [commanderId]: {
        id: commanderId,
        joinedAt: now,
        status: 'active',
        ...(accountId === null ? {} : { accountId }),
        ...(start === null ? {} : { start }),
        lastActivityAt: now,
        lastVisitAt: now,
      },
    },
  }),
};

/** Registers starting parts after the Commander's record. Throws on a bad or repeated ID. */
export function defineStartingParts(parts: readonly StartingPart[]): StartingParts {
  const all = [COMMANDER_RECORD_PART, ...parts];
  const seen = new Set<string>();
  for (const part of all) {
    if (!PART_ID.test(part.id)) throw new Error(`Bad starting part ID "${part.id}".`);
    if (seen.has(part.id)) throw new Error(`Starting part "${part.id}" is registered twice.`);
    seen.add(part.id);
  }
  return Object.freeze({ parts: Object.freeze(all) });
}

/** Every Commander's neglect decay chain (AR-0097), first checked when the grace period ends. */
export const NEGLECT_WATCH_PART: StartingPart = {
  id: 'neglect-watch',
  apply: (state, { commanderId, now }) => ensureNeglectWatch(state, commanderId, now),
};

/** The game's starting parts. Later epics add theirs here. */
export const STARTING_PARTS = defineStartingParts([
  NEGLECT_WATCH_PART,
  DEPARTMENTS_PART,
  FAVOR_PART,
  NUTRILLIUM_PART,
  // After the Nutrillium stock: the manifest balances against its NT-8 and NT-9 (AR-0163).
  MANIFEST_PART,
]);
