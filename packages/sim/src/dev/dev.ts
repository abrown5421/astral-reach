// Dev commands (AR-0020): a tiny, clearly fake system that exercises the whole command path before
// real game commands exist. The API registers it only when APP_ENV is local or test; staging and
// production never see these commands. It is not game design and has no canon behind it.
//
// - `dev-note`: adds a note to the acting Commander. A duplicate note is a rule rejection, so the
//   path has a real 422 to return.
// - `dev-schedule`: schedules a timer that adds a note when it fires, so tests can show timers
//   resolving before a command applies.
// - The `devNotes` view part shows a Commander their notes and pending dev timers.
// - The `grant-dev-unlock` dev action raises a Commander's interface stage or adds an unlock key,
//   and the dev `interface` view part (replacing the base one) adds those grants to what the
//   Commander's milestones give, so the HUD's panels and unlock notices can be tried (AR-0057).
// - The `grant-dev-milestone` dev action awards a Commander every milestone up to a number, so
//   what milestones unlock (a department level, a jump stage) can be tried (AR-0113).
// - The `set-dev-milestone-facts` dev action stands in for facts later epics will measure, so
//   milestones can be earned by their criteria (AR-0117, dev-milestone-facts.ts).
// - The `grant-dev-nutrillium` dev action adds Nutrillium to a Commander's stock (AR-0147).
// - The `repair-dev-jump-drive` dev action repairs damaged jump drive parts (AR-0149).
//
// Notes live as changes on the Commander's own entity (`commander:<id>`), so they are private.

import { fallDevCivilization, formDevBreakaway } from './dev-civilizations.js';
import {
  changeDevFavor,
  commitDevAtrocity,
  emergeDevFaction,
  startDevUnderground,
} from './dev-favor.js';
import { z } from 'zod';
import {
  changeKind,
  defineChangeKinds,
  entityPath,
  recordChange,
  viewEntity,
} from '../changes/index.js';
import {
  InterfacePartSchema,
  InterfaceStageSchema,
  laterStage,
  STARTING_INTERFACE,
  UnlockKeySchema,
  type InterfacePart,
} from '../contract/interface.js';
import { defineAction, defineActionRegistry } from '../actions/index.js';
import { defineCommand, reject } from '../commands/index.js';
import { CommanderIdSchema, type GalaxyState } from '../galaxy/index.js';
import { gameHours } from '../time/index.js';
import { defineTimerKinds, scheduleTimer, timerKind } from '../timers/index.js';
import { timerEndsAt } from '../timers/schema.js';
import {
  milestone,
  milestoneAwardedEvent,
  milestoneInterface,
  MilestoneNumberSchema,
  milestonesOf,
  type MilestoneNumber,
} from '../milestones/index.js';
import { viewPart } from '../views/index.js';
import { setDevMilestoneFacts } from './dev-milestone-facts.js';
import { grantDevMaterials } from './dev-materials.js';
import { grantDevOutbreak } from './dev-outbreak.js';
import { grantDevNutrillium } from './dev-nutrillium.js';
import { repairDevJumpDrive } from './dev-travel.js';

/** The entity that holds a Commander's dev notes. */
export const devNotesEntity = (commanderId: string): string => `commander:${commanderId}`;

interface DevNotesEntity {
  readonly notes: readonly string[];
}

/** The entity that holds a Commander's dev interface grants. */
export const devInterfaceEntity = (commanderId: string): string =>
  entityPath(['commander', commanderId], ['interface', 'dev']);

export const DEV_CHANGE_KINDS = defineChangeKinds({
  'dev-unlock': changeKind(
    z.object({ stage: InterfaceStageSchema.optional(), unlock: UnlockKeySchema.optional() }),
    (entity, { stage, unlock }) => {
      const current = entity as InterfacePart;
      return {
        stage: stage === undefined ? current.stage : laterStage(current.stage, stage),
        unlocks:
          unlock === undefined || current.unlocks.includes(unlock)
            ? current.unlocks
            : [...current.unlocks, unlock],
      };
    },
  ),
  'dev-note': changeKind(z.object({ text: z.string() }), (entity, { text }) => ({
    notes: [...(entity as DevNotesEntity).notes, text],
  })),
});

/** A Commander's dev notes, oldest first. */
export function devNotesOf(state: GalaxyState, commanderId: string): readonly string[] {
  const viewed = viewEntity<DevNotesEntity>(
    state,
    devNotesEntity(commanderId),
    { notes: [] },
    DEV_CHANGE_KINDS,
  );
  if (!viewed.ok) throw new Error(viewed.error.message);
  return viewed.value.notes;
}

function addNote(state: GalaxyState, commanderId: string, text: string, now: number): GalaxyState {
  const recorded = recordChange(
    state,
    { entity: devNotesEntity(commanderId), kind: 'dev-note', data: { text } },
    now,
    DEV_CHANGE_KINDS,
  );
  if (!recorded.ok) throw new Error(recorded.error.message);
  return recorded.value.state;
}

export const DEV_TIMER_KINDS = defineTimerKinds({
  'dev-timer': timerKind(z.object({ label: z.string() }), (state, timer, { now }) => {
    if (timer.owner === null) return { state, events: [] };
    return {
      state: addNote(state, timer.owner, `timer: ${timer.payload.label}`, now),
      events: [{ kind: 'dev-timer-fired', data: { label: timer.payload.label } }],
    };
  }),
});

/** The longest dev timer: one game year (one real day). */
const MAX_DEV_TIMER_GAME_HOURS = 24 * 366;

export const devNote = defineCommand(
  'dev-note',
  { text: z.string().trim().min(1).max(200) },
  (state, { text }, { commanderId, now }) => {
    if (devNotesOf(state, commanderId).includes(text)) {
      return reject('CONFLICT', 'You already have that note.');
    }
    return {
      state: addNote(state, commanderId, text, now),
      events: [{ kind: 'dev-note-added', data: { text } }],
    };
  },
);

export const devSchedule = defineCommand(
  'dev-schedule',
  {
    label: z.string().trim().min(1).max(40),
    afterGameHours: z.number().int().min(1).max(MAX_DEV_TIMER_GAME_HOURS),
  },
  (state, { label, afterGameHours }, { commanderId, now }) => {
    const scheduled = scheduleTimer(
      state,
      {
        kind: 'dev-timer',
        duration: gameHours(afterGameHours),
        payload: { label },
        owner: commanderId,
      },
      now,
      DEV_TIMER_KINDS,
    );
    if (!scheduled.ok) return reject('INVALID_CONTEXT', scheduled.error.message);
    return {
      state: scheduled.state,
      events: [
        {
          kind: 'dev-timer-scheduled',
          data: { label, endsAt: timerEndsAt(scheduled.timer) },
        },
      ],
    };
  },
);

/** The dev commands, for registries in local and test builds. */
export const DEV_COMMAND_DEFINITIONS = [devNote, devSchedule] as const;

// Dev actions (AR-0041): debug changes sent through `POST /api/dev/galaxies/:id/actions`, never
// through the command path. Later epics add real ones (grant materials, reveal the map, …).

/** Adds a note to any Commander in the galaxy: no duplicate check, no acting Commander needed. */
export const addDevNote = defineAction(
  'add-dev-note',
  { commanderId: CommanderIdSchema, text: z.string().trim().min(1).max(200) },
  (state, { commanderId, text }, { now }) => {
    if (!Object.hasOwn(state.commanders, commanderId)) {
      return reject('NOT_FOUND', `No Commander ${commanderId} in this galaxy.`);
    }
    return {
      state: addNote(state, commanderId, text, now),
      events: [{ kind: 'dev-note-added', data: { text }, commanderId }],
    };
  },
);

/** A Commander's interface with their dev grants applied. */
export function devInterfaceOf(state: GalaxyState, commanderId: string): InterfacePart {
  const viewed = viewEntity<InterfacePart>(
    state,
    devInterfaceEntity(commanderId),
    STARTING_INTERFACE,
    DEV_CHANGE_KINDS,
  );
  if (!viewed.ok) throw new Error(viewed.error.message);
  return viewed.value;
}

/** Raises a Commander's interface stage or adds an unlock key: stand-ins for milestone unlocks. */
export const grantDevUnlock = defineAction(
  'grant-dev-unlock',
  {
    commanderId: CommanderIdSchema,
    stage: InterfaceStageSchema.optional(),
    unlock: UnlockKeySchema.optional(),
  },
  (state, { commanderId, stage, unlock }, { now }) => {
    if (!Object.hasOwn(state.commanders, commanderId)) {
      return reject('NOT_FOUND', `No Commander ${commanderId} in this galaxy.`);
    }
    if (stage === undefined && unlock === undefined) {
      return reject('VALIDATION', 'Name a stage, an unlock key, or both.');
    }
    const data = {
      ...(stage === undefined ? {} : { stage }),
      ...(unlock === undefined ? {} : { unlock }),
    };
    const recorded = recordChange(
      state,
      { entity: devInterfaceEntity(commanderId), kind: 'dev-unlock', data },
      now,
      DEV_CHANGE_KINDS,
    );
    if (!recorded.ok) return reject('INVALID_CONTEXT', recorded.error.message);
    return { state: recorded.value.state, events: [] };
  },
);

/**
 * Awards a Commander every milestone up to `number` that they don't have yet, whatever its
 * requirements, as if each were met now. Milestones only rise, as in play (49g).
 */
export const grantDevMilestone = defineAction(
  'grant-dev-milestone',
  { commanderId: CommanderIdSchema, number: MilestoneNumberSchema },
  (state, { commanderId, number }, { now }) => {
    if (!Object.hasOwn(state.commanders, commanderId)) {
      return reject('NOT_FOUND', `No Commander ${commanderId} in this galaxy.`);
    }
    const awarded = [...milestonesOf(state, commanderId).awarded];
    if (awarded.length >= number) {
      return reject('INVALID_CONTEXT', `Commander ${commanderId} already has milestone ${number}.`);
    }
    const events = [];
    while (awarded.length < number) {
      const next = milestone((awarded.length + 1) as MilestoneNumber);
      awarded.push({ number: next.number, at: now });
      events.push(milestoneAwardedEvent(commanderId, next));
    }
    return {
      state: {
        ...state,
        milestones: {
          ...state.milestones,
          [commanderId]: { awarded, closed: milestonesOf(state, commanderId).closed },
        },
      },
      events,
    };
  },
);

/** The dev actions channel, for local and test builds only. */
export const DEV_ACTIONS = defineActionRegistry('dev', [
  addDevNote,
  grantDevUnlock,
  grantDevMilestone,
  setDevMilestoneFacts,
  changeDevFavor,
  emergeDevFaction,
  commitDevAtrocity,
  startDevUnderground,
  formDevBreakaway,
  fallDevCivilization,
  grantDevNutrillium,
  repairDevJumpDrive,
  grantDevMaterials,
  grantDevOutbreak,
]);

export const DevNotesPartSchema = z.strictObject({
  notes: z.array(z.string()),
  pendingTimers: z.array(z.strictObject({ label: z.string(), endsAt: z.number().int() })),
});

/** Dev view parts. `interface` replaces the base part in dev builds, adding the dev grants. */
export const DEV_VIEW_PARTS = {
  interface: viewPart(InterfacePartSchema, (state, commanderId) => {
    const fromMilestones = milestoneInterface(state, commanderId);
    const grants = devInterfaceOf(state, commanderId);
    return {
      stage: laterStage(fromMilestones.stage, grants.stage),
      unlocks: [...new Set([...fromMilestones.unlocks, ...grants.unlocks])],
    };
  }),
  devNotes: viewPart(DevNotesPartSchema, (state, commanderId) => ({
    notes: [...devNotesOf(state, commanderId)],
    pendingTimers: state.timers
      .filter((timer) => timer.kind === 'dev-timer' && timer.owner === commanderId)
      .map((timer) => ({
        label: (timer.payload as { label: string }).label,
        endsAt: timerEndsAt(timer),
      })),
  })),
} as const;
