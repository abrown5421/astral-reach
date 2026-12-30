// Adding a Commander to a galaxy (AR-0092): a pure function the API runs through the galaxy write
// path when a player begins an expedition (AR-0093). It builds the Commander from every registered
// starting part, each with a random stream from the Commander's seed, and refuses a starting
// region that's already used.

import { runHandler, reject, type CommandResult } from '../commands/index.js';
import type { CommanderId, CommanderStart, GalaxyState } from '../galaxy/index.js';
import { GENERATORS } from '../generators/index.js';
import { awardMilestones } from '../milestones/engine.js';
import type { Seed } from '../rng/index.js';
import { STARTING_PARTS, type StartingParts } from './starting-state.js';

export interface NewCommander {
  /** The Commander's ID; `commander-<sequence>` by default (`nextCommanderId`). */
  readonly commanderId?: CommanderId;
  /** The owning Player Account, or null for Commanders placed by dev tools and scenarios. */
  readonly accountId: string | null;
  /** The starting region (index and arrival system), or null when placed by dev tools or scenarios. */
  readonly start: CommanderStart | null;
  /** Server time (epoch ms). */
  readonly now: number;
}

export type AddCommanderResult = CommandResult & { readonly commanderId: CommanderId };

/**
 * The ID the next added Commander gets: `commander-<sequence>`, deterministic, or the next number
 * up if a Commander placed directly (dev tools, scenarios) already has that one.
 */
export function nextCommanderId(state: GalaxyState): CommanderId {
  let n = state.sequence;
  while (Object.hasOwn(state.commanders, `commander-${n}`)) n += 1;
  return `commander-${n}`;
}

/** The Commander's seed: the root of its starting rolls (AR-0002). */
export function commanderSeed(state: GalaxyState, commanderId: CommanderId): Seed {
  const found = GENERATORS.generatorFor(state.generatorVersion);
  if (!found.ok) throw new Error(found.error.message);
  return found.generator.seeds.stream(state.seed, 'commander', commanderId);
}

/** The starting regions Commanders already hold. */
export function usedRegions(state: GalaxyState): ReadonlySet<number> {
  const used = new Set<number>();
  for (const commander of Object.values(state.commanders)) {
    if (commander.start !== undefined) used.add(commander.start.regionIndex);
  }
  return used;
}

/** Adds a Commander built from every starting part, or a rejection (the state is unchanged). */
export function addCommander(
  state: GalaxyState,
  commander: NewCommander,
  startingParts: StartingParts = STARTING_PARTS,
): AddCommanderResult {
  const { accountId, start, now } = commander;
  const commanderId = commander.commanderId ?? nextCommanderId(state);
  const result = runHandler(state, {
    label: 'add-commander',
    stream: 'commander',
    now,
    defaultCommanderId: commanderId,
    invoke: (input) => {
      if (Object.hasOwn(input.commanders, commanderId)) {
        return reject('CONFLICT', `Commander ${commanderId} is already in this galaxy.`);
      }
      if (start !== null && usedRegions(input).has(start.regionIndex)) {
        return reject('CONFLICT', `Starting region ${start.regionIndex} is already taken.`);
      }
      if (
        accountId !== null &&
        Object.values(input.commanders).some(
          (other) => other.accountId === accountId && other.ended === undefined,
        )
      ) {
        return reject('CONFLICT', 'That account already has a Commander in this galaxy.');
      }
      const found = GENERATORS.generatorFor(input.generatorVersion);
      if (!found.ok) throw new Error(found.error.message);
      const { generator } = found;
      const root = commanderSeed(input, commanderId);
      let next = input;
      for (const part of startingParts.parts) {
        const rng = generator.rng(generator.seeds.child(root, part.id));
        next = part.apply(next, { commanderId, accountId, start, now, rng });
      }
      if (!Object.hasOwn(next.commanders, commanderId)) {
        throw new Error('The starting parts did not add the Commander.');
      }
      // Starting is Expedition's requirement: it's awarded on joining (AR-0112).
      const awarded = awardMilestones(next, commanderId, now);
      return {
        state: awarded.state,
        events: [
          {
            kind: 'commander-joined',
            data: { commanderId, regionIndex: start?.regionIndex ?? null },
          },
          ...awarded.events,
        ],
      };
    },
  });
  return { ...result, commanderId };
}

/**
 * Places Commanders with these IDs at `now`, with no account or region, through every starting
 * part: dev galaxies and resets (dev tools only). Throws if one can't be added.
 */
export function placeCommanders(
  state: GalaxyState,
  commanderIds: readonly CommanderId[],
  now: number,
  startingParts: StartingParts = STARTING_PARTS,
): GalaxyState {
  let next = state;
  for (const commanderId of commanderIds) {
    const added = addCommander(
      next,
      { commanderId, accountId: null, start: null, now },
      startingParts,
    );
    if (!added.ok) throw new Error(`Could not place ${commanderId}: ${added.rejection.message}`);
    next = added.state;
  }
  return next;
}
