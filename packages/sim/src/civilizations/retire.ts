// Retire Command (AR-0129; 0082 56g): a player ends their civilization voluntarily. It isn't a
// loss: the civilization becomes an Heir State, a living NPC civilization shaped by the internal
// faction that inherits it, and the galaxy's history records a retirement, not a fall.
//
// - **A clear warning and a typed confirmation:** `retire-command` needs `confirmation` to be the
//   word RETIRE; otherwise it is refused with the warning.
// - **The heir:** the seed picks it from the internal factions, weighted by influence times favor
//   (Q108). The A.R.I. Loyalists can inherit only if the Commander never defected (they hand it to
//   A.R.I. as a protectorate); a conquered people can't.
// - Not during a Collapse Crisis: retiring would turn the one loss into a retirement.

import { z } from 'zod';
import { defineCommand, reject } from '../commands/index.js';
import { ARI_HOLDER, favorOf, factionInfluence, internalFactionType } from '../favor/index.js';
import { favorValue } from '../favor/fading.js';
import type { InternalFactionType } from '../favor/holders.js';
import type { GalaxyState } from '../galaxy/index.js';
import { GENERATORS } from '../generators/index.js';
import { childSeed } from '../seed/index.js';
import { addCivilization, commanderEnd, endCommander } from './civilizations.js';

/** Event: the Commander retired; their civilization became an Heir State. */
export const COMMAND_RETIRED_EVENT = 'command-retired';

/** The word the player types to confirm. */
export const RETIRE_CONFIRMATION = 'RETIRE';

/** What retiring means, spelled out before it is confirmed. */
export function retireWarning(): string {
  return [
    'Retire Command ends your civilization for good. It is not a loss: one of your factions',
    'inherits it, and it lives on as an Heir State. You can begin a new expedition afterwards,',
    `with nothing carried over. Type ${RETIRE_CONFIRMATION} as the confirmation to retire.`,
  ].join(' ');
}

/** Each internal faction that may inherit, with its weight: influence times favor (0082 56g). */
export function heirWeights(
  state: GalaxyState,
  commanderId: string,
  now: number,
): readonly {
  readonly holderId: string;
  readonly type: InternalFactionType;
  readonly weight: number;
}[] {
  const favor = favorOf(state, commanderId);
  const defected = favor.holders[ARI_HOLDER]?.ariDefected === true;
  const influence = factionInfluence(state, commanderId);
  return Object.entries(favor.holders)
    .flatMap(([holderId, record]) => {
      const type = internalFactionType(holderId);
      if (type === null || type === 'conquered') return [];
      if (type === 'ari-loyalists' && (defected || favor.underground !== undefined)) return [];
      const weight = (influence[holderId] ?? 0) * favorValue(record, now);
      return [{ holderId, type, weight }];
    })
    .sort((a, b) => a.holderId.localeCompare(b.holderId));
}

/** The faction the seed picks to inherit, or null if none can (no factions, all at 0). */
export function pickHeir(
  state: GalaxyState,
  commanderId: string,
  now: number,
): InternalFactionType | null {
  const weights = heirWeights(state, commanderId, now);
  const total = weights.reduce((sum, w) => sum + w.weight, 0);
  if (weights.length === 0) return null;
  // All at 0 favor: the most influential inherits by the same seeded draw, evenly.
  const even = total <= 0;
  const found = GENERATORS.generatorFor(state.generatorVersion);
  if (!found.ok) throw new Error(found.error.message);
  const { generator } = found;
  const stream = generator.seeds.stream(state.seed, 'retirement', commanderId);
  const roll =
    generator.rng(childSeed(stream, 'heir')).nextFloat() * (even ? weights.length : total);
  let reached = 0;
  for (const w of weights) {
    reached += even ? 1 : w.weight;
    if (roll < reached) return w.type;
  }
  return (weights[weights.length - 1] as (typeof weights)[number]).type;
}

/** `retire-command`: ends the Commander's civilization as an Heir State, once confirmed. */
export const retireCommand = defineCommand(
  'retire-command',
  { confirmation: z.string().max(40).default('') },
  (state, { confirmation }, { commanderId, now }) => {
    if (commanderEnd(state, commanderId) !== undefined) {
      return reject('CONFLICT', 'Your command has already ended.');
    }
    if (favorOf(state, commanderId).collapse?.crisis !== undefined) {
      return reject(
        'NOT_ALLOWED',
        'Retire Command is closed during a Collapse Crisis. Win your people back or abdicate first.',
      );
    }
    if (confirmation.trim() !== RETIRE_CONFIRMATION) return reject('NOT_ALLOWED', retireWarning());
    const heir = pickHeir(state, commanderId, now) ?? 'crew';
    const added = addCivilization(
      state,
      { kind: 'heir-state', formedAt: now, fromCommanderId: commanderId, holdingIds: [], heir },
      'retirement',
    );
    return {
      state: endCommander(added.state, commanderId, {
        at: now,
        fate: 'retired',
        civilizationId: added.id,
      }),
      events: [{ kind: COMMAND_RETIRED_EVENT, data: { civilizationId: added.id, heir } }],
    };
  },
);
