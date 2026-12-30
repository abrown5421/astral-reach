// Recovery actions (AR-0127; 0082 56c, 0061, 0062): during trouble there is always a way out.
// Each is a command, previewed in the favor view with its effects after the caps, and each goes
// through the favor change API, so the caps hold and the collapse stage follows (AR-0126).
//
// - **Concessions:** autonomy for a troubled faction (Unfriendly or worse): it gains favor, and
//   the Commander pays in output (`concessionModifier`) and control (holdings, E21, read the active
//   concessions) for a while. No materials, so it is always affordable. One at a time per faction.
// - **Amnesty:** at Rebellion or in a Crisis, pardon the rebels: every faction at Hostile or worse
//   gains, and the Colonists too; the Guard loses. Once a game year.
// - **Relief:** food, materials or currency (task-system inputs, E15, E21) handed to chosen
//   factions: favor per unit given, capped per faction.
// - **Abdication:** in a Crisis, the last resort, always available: the Commander steps down
//   (successor choice, E23), every faction below Unfriendly is raised to it, ending the Crisis.
//   Holdings already lost stay lost.
//
// A fallen civilization (game over) has no recovery actions.

import { z } from 'zod';
import { defineCommand, reject, type Rejection } from '../commands/index.js';
import type { TaskInputKind } from '../departments/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { toGameDuration, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { applyFavorChanges, favorOf, type FavorChange } from './change.js';
import { collapseOf, hasFallen, RECOVERY_ACTIONS, type RecoveryAction } from './collapse.js';
import { favorValue } from './fading.js';
import {
  FavorHolderIdSchema,
  type CommanderFavor,
  type Concession,
  type FavorRecord,
} from './schema.js';
import { FAVOR_TIER_FLOORS, favorTier, tierAtLeast } from './tiers.js';

/** Event: the Commander granted a faction autonomy. */
export const CONCESSIONS_GRANTED_EVENT = 'concessions-granted';
/** Event: the Commander pardoned the rebels. */
export const AMNESTY_GRANTED_EVENT = 'amnesty-granted';
/** Event: the Commander handed out relief. */
export const RELIEF_SENT_EVENT = 'relief-sent';
/** Event: the Commander stepped down; successor choice follows (E23). */
export const COMMANDER_ABDICATED_EVENT = 'commander-abdicated';

/** Where abdication sets factions below it: just inside Unfriendly (0082 56c). */
const ABDICATION_RESET = FAVOR_TIER_FLOORS.unfriendly + 0.01;

const internalFactions = (favor: CommanderFavor) =>
  Object.entries(favor.holders).filter(([, r]) => r.kind === 'internal-faction');

const valueAt = (record: FavorRecord, now: number) => favorValue(record, now);

/** Troubled: at Unfriendly or worse. */
const troubled = (record: FavorRecord, now: number) =>
  !tierAtLeast(favorTier(valueAt(record, now)), 'neutral');

/** The Commander's concessions still in force at `now`. */
export function activeConcessions(
  state: GalaxyState,
  commanderId: string,
  now: number,
): readonly Concession[] {
  return (favorOf(state, commanderId).recovery?.concessions ?? []).filter((c) => c.until > now);
}

/**
 * The output multiplier from the concessions in force (0082 56c: autonomy costs output). Output
 * systems (E20, E21) apply it, with the Unrest modifier.
 */
export function concessionModifier(state: GalaxyState, commanderId: string, now: number): number {
  const count = activeConcessions(state, commanderId, now).length;
  return Math.max(0, 1 - count * tuning.favor.concessionOutputCost.value);
}

/** A recovery action's changes, or why it isn't open. */
type Planned = { readonly changes: readonly FavorChange[] } | { readonly refused: Rejection };

const refuse = (code: Rejection['code'], message: string): Planned => ({
  refused: { code, message },
});

function planConcessions(
  state: GalaxyState,
  commanderId: string,
  holderId: string,
  now: number,
): Planned {
  const record = favorOf(state, commanderId).holders[holderId];
  if (record?.kind !== 'internal-faction') {
    return refuse('NOT_FOUND', `"${holderId}" is not one of your people's factions.`);
  }
  if (activeConcessions(state, commanderId, now).some((c) => c.holderId === holderId)) {
    return refuse('CONFLICT', 'That faction already has its autonomy.');
  }
  if (!troubled(record, now)) {
    return refuse('NOT_ALLOWED', 'Concessions are for a faction at Unfriendly or worse.');
  }
  return { changes: [{ holderId, delta: tuning.favor.concessionGain.value }] };
}

function planAmnesty(state: GalaxyState, commanderId: string, now: number): Planned {
  const stage = collapseOf(state, commanderId)?.stage;
  if (stage !== 'rebellion' && stage !== 'crisis') {
    return refuse('NOT_ALLOWED', 'Amnesty pardons rebels: there is no rebellion to pardon.');
  }
  const last = favorOf(state, commanderId).recovery?.amnestyAt;
  if (last !== undefined && toGameDuration(now - last) < tuning.favor.amnestyCooldown.value) {
    return refuse('CONFLICT', 'An amnesty was granted less than a game year ago.');
  }
  const gain = tuning.favor.amnestyGain.value;
  const changes: FavorChange[] = [];
  for (const [holderId, record] of internalFactions(favorOf(state, commanderId))) {
    if (holderId === 'guard') {
      changes.push({ holderId, delta: -tuning.favor.amnestyGuardCost.value });
    } else if (
      holderId === 'colonists' ||
      !tierAtLeast(favorTier(valueAt(record, now)), 'unfriendly')
    ) {
      changes.push({ holderId, delta: gain });
    }
  }
  return { changes };
}

function planRelief(
  state: GalaxyState,
  commanderId: string,
  holderIds: readonly string[],
  amount: number,
): Planned {
  const favor = favorOf(state, commanderId);
  for (const holderId of holderIds) {
    if (favor.holders[holderId]?.kind !== 'internal-faction') {
      return refuse('NOT_FOUND', `"${holderId}" is not one of your people's factions.`);
    }
  }
  const each = Math.min(
    tuning.favor.reliefCapPerFaction.value,
    (amount * tuning.favor.reliefFavorPerUnit.value) / holderIds.length,
  );
  return { changes: holderIds.map((holderId) => ({ holderId, delta: each })) };
}

function planAbdication(state: GalaxyState, commanderId: string, now: number): Planned {
  if (collapseOf(state, commanderId)?.crisis === undefined) {
    return refuse('NOT_ALLOWED', 'Abdication is the last resort, open only in a Collapse Crisis.');
  }
  const changes: FavorChange[] = [];
  for (const [holderId, record] of internalFactions(favorOf(state, commanderId))) {
    const value = valueAt(record, now);
    if (value < ABDICATION_RESET) changes.push({ holderId, delta: ABDICATION_RESET - value });
  }
  return { changes };
}

/** Each holder's change after the caps, as the action would make it now. */
function effectsOf(
  state: GalaxyState,
  commanderId: string,
  changes: readonly FavorChange[],
  now: number,
): Record<string, number> {
  return applyFavorChanges(state, commanderId, changes, {
    source: 'deliberate',
    reason: 'preview',
    now,
  }).applied;
}

/** One recovery action as the favor view offers it. */
export const RecoveryOptionSchema = z.strictObject({
  action: z.enum(RECOVERY_ACTIONS),
  /** The faction it is for (concessions), or null. */
  holderId: FavorHolderIdSchema.nullable(),
  available: z.boolean(),
  /** Why it isn't open, or null. */
  reason: z.string().nullable(),
  /** Each holder's change after the caps; for relief, per unit given to one faction. */
  effects: z.record(FavorHolderIdSchema, z.number()),
});
export type RecoveryOption = z.infer<typeof RecoveryOptionSchema>;

/**
 * The recovery actions offered to the Commander at `now`: none without trouble (a faction at
 * Unfriendly or worse, or a collapse stage) or after the fall. Concessions are listed per troubled
 * faction.
 */
export function recoveryOptions(
  state: GalaxyState,
  commanderId: string,
  now: number,
): RecoveryOption[] {
  const favor = favorOf(state, commanderId);
  const factions = internalFactions(favor);
  const atRisk = factions.filter(([, r]) => troubled(r, now));
  if (hasFallen(state, commanderId) || (atRisk.length === 0 && favor.collapse === undefined)) {
    return [];
  }
  const option = (action: RecoveryAction, holderId: string | null, planned: Planned) =>
    'refused' in planned
      ? { action, holderId, available: false, reason: planned.refused.message, effects: {} }
      : {
          action,
          holderId,
          available: true,
          reason: null,
          effects: effectsOf(state, commanderId, planned.changes, now),
        };
  const perUnit = Math.min(
    tuning.favor.reliefCapPerFaction.value,
    tuning.favor.reliefFavorPerUnit.value,
  );
  return [
    ...atRisk.map(([id]) =>
      option('concessions', id, planConcessions(state, commanderId, id, now)),
    ),
    option('amnesty', null, planAmnesty(state, commanderId, now)),
    {
      action: 'relief',
      holderId: null,
      available: atRisk.length > 0,
      reason: atRisk.length > 0 ? null : 'No faction is at Unfriendly or worse.',
      effects: Object.fromEntries(atRisk.map(([id]) => [id, perUnit])),
    },
    option('abdication', null, planAbdication(state, commanderId, now)),
  ];
}

function withRecovery(
  state: GalaxyState,
  commanderId: string,
  update: (recovery: NonNullable<CommanderFavor['recovery']>) => CommanderFavor['recovery'],
): GalaxyState {
  const favor = favorOf(state, commanderId);
  return {
    ...state,
    favor: { ...state.favor, [commanderId]: { ...favor, recovery: update(favor.recovery ?? {}) } },
  };
}

/** Applies a planned action's changes, deliberately, with the action as the reason. */
function carryOut(
  state: GalaxyState,
  commanderId: string,
  changes: readonly FavorChange[],
  reason: RecoveryAction,
  now: number,
) {
  return applyFavorChanges(state, commanderId, changes, { source: 'deliberate', reason, now });
}

const FALLEN = 'Your rule is over: there is nothing left to recover.';

/** `grant-concessions`: autonomy for one troubled faction. */
export const grantConcessions = defineCommand(
  'grant-concessions',
  { holderId: FavorHolderIdSchema },
  (state, { holderId }, { commanderId, now }) => {
    if (hasFallen(state, commanderId)) return reject('NOT_ALLOWED', FALLEN);
    const planned = planConcessions(state, commanderId, holderId, now);
    if ('refused' in planned) return reject(planned.refused.code, planned.refused.message);
    const done = carryOut(state, commanderId, planned.changes, 'concessions', now);
    const until = now + toRealMs(tuning.favor.concessionDuration.value);
    return {
      state: withRecovery(done.state, commanderId, (r) => ({
        ...r,
        concessions: [
          ...(r.concessions ?? []).filter((c) => c.until > now),
          { holderId, at: now, until },
        ],
      })),
      events: [
        {
          kind: CONCESSIONS_GRANTED_EVENT,
          data: { holderId, until, outputCost: tuning.favor.concessionOutputCost.value },
        },
        ...done.events,
      ],
    };
  },
);

/** `grant-amnesty`: pardon the rebels, at a cost in Guard favor. */
export const grantAmnesty = defineCommand(
  'grant-amnesty',
  {},
  (state, _command, { commanderId, now }) => {
    if (hasFallen(state, commanderId)) return reject('NOT_ALLOWED', FALLEN);
    const planned = planAmnesty(state, commanderId, now);
    if ('refused' in planned) return reject(planned.refused.code, planned.refused.message);
    const done = carryOut(state, commanderId, planned.changes, 'amnesty', now);
    return {
      state: withRecovery(done.state, commanderId, (r) => ({ ...r, amnestyAt: now })),
      events: [
        {
          kind: AMNESTY_GRANTED_EVENT,
          data: { pardoned: planned.changes.filter((c) => c.delta > 0).map((c) => c.holderId) },
        },
        ...done.events,
      ],
    };
  },
);

/** `send-relief`, for the inputs relief can hand out (the task system's: materials, food, …). */
export function sendReliefCommand(inputs: Readonly<Record<string, TaskInputKind>>) {
  return defineCommand(
    'send-relief',
    {
      holderIds: z.array(FavorHolderIdSchema).min(1).max(12),
      input: z.strictObject({ kind: z.string().min(1).max(40), id: z.string().min(1).max(80) }),
      amount: z.number().int().positive(),
    },
    (state, { holderIds, input, amount }, { commanderId, now }) => {
      if (hasFallen(state, commanderId)) return reject('NOT_ALLOWED', FALLEN);
      const kind = Object.hasOwn(inputs, input.kind) ? inputs[input.kind] : undefined;
      if (kind === undefined) {
        return reject(
          'NOT_ALLOWED',
          `Relief can't hand out ${input.kind} yet: there is none to give.`,
        );
      }
      if (kind.available(state, commanderId, input.id) < amount) {
        return reject('NOT_ALLOWED', `Not enough ${input.id} for that much relief.`);
      }
      const unique = [...new Set(holderIds)];
      const planned = planRelief(state, commanderId, unique, amount);
      if ('refused' in planned) return reject(planned.refused.code, planned.refused.message);
      const paid = kind.take(state, commanderId, input.id, amount, now);
      const done = carryOut(paid, commanderId, planned.changes, 'relief', now);
      return {
        state: done.state,
        events: [
          { kind: RELIEF_SENT_EVENT, data: { holderIds: unique, input, amount } },
          ...done.events,
        ],
      };
    },
  );
}

/** What abdication costs and does, spelled out before it is confirmed. */
export function abdicationWarning(): string {
  return [
    'Abdication: you step down, and you choose a successor early.',
    'Every faction below Unfriendly is raised to it, and the Collapse Crisis ends.',
    'Holdings already lost stay lost. Send again with "confirm": true to step down.',
  ].join(' ');
}

/** `abdicate`: the last resort in a Collapse Crisis. Needs `confirm: true`. */
export const abdicate = defineCommand(
  'abdicate',
  { confirm: z.boolean().default(false) },
  (state, { confirm }, { commanderId, now }) => {
    if (hasFallen(state, commanderId)) return reject('NOT_ALLOWED', FALLEN);
    const planned = planAbdication(state, commanderId, now);
    if ('refused' in planned) return reject(planned.refused.code, planned.refused.message);
    if (!confirm) return reject('NOT_ALLOWED', abdicationWarning());
    const done = carryOut(state, commanderId, planned.changes, 'abdication', now);
    return {
      state: withRecovery(done.state, commanderId, (r) => ({ ...r, abdicatedAt: now })),
      events: [
        { kind: COMMANDER_ABDICATED_EVENT, data: { successorChoice: 'pending' } },
        ...done.events,
      ],
    };
  },
);

/** The recovery commands, for the inputs relief can hand out. */
export function recoveryCommands(inputs: Readonly<Record<string, TaskInputKind>>) {
  return [grantConcessions, grantAmnesty, sendReliefCommand(inputs), abdicate] as const;
}
