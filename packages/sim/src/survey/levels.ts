// The three survey levels (AR-0134; 0054 8b–8d): task kinds that reveal more about a body for more
// time, travel and risk.
//
// | Level | Task            | Departments          | Needs                   | Time (real) |
// |-------|-----------------|----------------------|-------------------------|-------------|
// | 1     | Orbital scan    | Telemetry + Science  | anywhere in the system  | ~1–2 hours  |
// | 2     | Detailed survey | Science + Telemetry  | the vessel at the body  | ~4–6 hours  |
// | 3     | Ground survey   | Science + Tactical   | a landing               | ~8–12 hours |
//
// Bigger bodies take longer. A level can be done without the ones below it; knowledge keeps the
// highest, and each level reveals everything below it too. A ground survey sends a landing party:
// the hook for injury and disease exposure (E16) is called when it lands.

import { z } from 'zod';
import type { EventInput } from '../commands/index.js';
import type { DepartmentId } from '../departments/schema.js';
import { taskKind, type TaskKind } from '../departments/tasks.js';
import type { GalaxyState } from '../galaxy/index.js';
import type { Body } from '../space/index.js';
import {
  GameDurationSchema,
  toGameDuration,
  type GameDuration,
  MS_PER_HOUR,
} from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { galaxyOf, surveyedSystem, type SurveyedSystem } from './generation.js';
import { applyFinds, NO_FIND_HOOKS, surveyFinds, type FindHooks } from './finds.js';
import { currentCapability, recordSurvey, systemView } from './knowledge.js';
import type { LocationProvider } from './location.js';
import { grantNamingRight } from './naming.js';
import type { SurveyLevel } from './schema.js';

export const SURVEY_LEVEL_KINDS = ['orbital-scan', 'detailed-survey', 'ground-survey'] as const;
export type SurveyLevelKind = (typeof SURVEY_LEVEL_KINDS)[number];

/** The level each task reaches. */
export const LEVEL_OF: Readonly<Record<SurveyLevelKind, 1 | 2 | 3>> = {
  'orbital-scan': 1,
  'detailed-survey': 2,
  'ground-survey': 3,
};

const NAMES: Readonly<Record<SurveyLevelKind, string>> = {
  'orbital-scan': 'Orbital Scan',
  'detailed-survey': 'Detailed Survey',
  'ground-survey': 'Ground Survey',
};

const DEPARTMENTS: Readonly<Record<SurveyLevelKind, readonly [DepartmentId, DepartmentId]>> = {
  'orbital-scan': ['telemetry', 'science'],
  'detailed-survey': ['science', 'telemetry'],
  'ground-survey': ['science', 'tactical'],
};

/** What surveying calls out to systems built later. */
export interface SurveyHooks {
  /** A ground survey's landing party set down (injury and disease exposure, E16). */
  readonly landed: (
    state: GalaxyState,
    commanderId: string,
    landing: { readonly systemId: string; readonly bodyId: string; readonly now: number },
  ) => { readonly state: GalaxyState; readonly events: readonly EventInput[] };
  /** What each survey find calls out to (AR-0136). */
  readonly finds: FindHooks;
  /** After every completed survey: the Commander's Survey Chart of the body (AR-0140). */
  readonly surveyed: (
    state: GalaxyState,
    commanderId: string,
    done: { readonly systemId: string; readonly bodyId: string; readonly now: number },
  ) => { readonly state: GalaxyState; readonly events: readonly EventInput[] };
}

/** No hooks yet: landing parties come back unharmed until crew survival (E16). */
export const NO_SURVEY_HOOKS: SurveyHooks = Object.freeze({
  landed: (state: GalaxyState) => ({ state, events: [] }),
  finds: NO_FIND_HOOKS,
  surveyed: (state: GalaxyState) => ({ state, events: [] }),
});

/** How far between the smallest and the largest body a radius sits (0 to 1, by its logarithm). */
export function sizeShare(radius: number): number {
  const [small, large] = tuning.surveying.surveySizeRange.value;
  const r = Math.max(radius, small);
  return Math.min(1, Math.max(0, Math.log(r / small) / Math.log(large / small)));
}

/** A survey's base time in real milliseconds: its level's range, longer for bigger bodies (Q105). */
export function surveyTime(level: 1 | 2 | 3, radius: number): number {
  const [min, max] = tuning.surveying.surveyHours.value[level - 1] as readonly [number, number];
  return Math.round((min + (max - min) * sizeShare(radius)) * MS_PER_HOUR);
}

const SurveyParamsSchema = z.strictObject({
  bodyId: z.string().min(1),
  /** The body's system: the one the vessel is in (the default). */
  systemId: z.string().min(1).optional(),
});
type SurveyParams = z.infer<typeof SurveyParamsSchema>;

export interface SurveyTarget {
  readonly system: SurveyedSystem;
  readonly body: Body;
}

/** The body a survey (or scan) is aimed at, or why it can't be. */
export function surveyTarget(
  state: GalaxyState,
  commanderId: string,
  params: SurveyParams,
  location: LocationProvider,
): SurveyTarget | string {
  const here = location.locate(state, commanderId).systemId;
  const systemId = params.systemId ?? here;
  if (systemId !== here) return 'The vessel must be in that system to survey it.';
  const system = surveyedSystem(galaxyOf(state), systemId);
  const body = system?.bodies.find((b) => b.id === params.bodyId);
  if (system === undefined || body === undefined) return 'There is no such body here.';
  if (!systemView(state, commanderId, system, location).bodies.has(body.id)) {
    return 'That body hasn’t been found yet. A System Sweep may find it.';
  }
  return { system, body };
}

/** Why a survey level can't start on a body now, or undefined if it can (the task kind's check). */
export function surveyProblem(
  state: GalaxyState,
  commanderId: string,
  level: 1 | 2 | 3,
  params: SurveyParams,
  location: LocationProvider,
): string | undefined {
  const found = surveyTarget(state, commanderId, params, location);
  if (typeof found === 'string') return found;
  const designation = found.system.designations.bodies.get(found.body.id) ?? found.body.id;
  if (level === 3 && found.system.detail.physics.get(found.body.id)?.surface !== true) {
    return `There is nowhere to land on ${designation}.`;
  }
  // Detailed and ground surveys need the vessel orbiting the body (0054 8c, AR-0148).
  if (level >= 2) {
    const problem = location.reachProblem(
      state,
      commanderId,
      found.system.system.id,
      found.body.id,
    );
    if (problem !== undefined) return problem;
  }
  return undefined;
}

/** A survey the Commander could start on a body, as the system map offers it (AR-0143). */
export const SurveyActionSchema = z.strictObject({
  kind: z.enum(SURVEY_LEVEL_KINDS),
  name: z.string(),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  /** The department that leads it and the one that supports it. */
  lead: z.string(),
  support: z.string(),
  /** Its base time, before crew, heads and morale (0102). */
  baseDuration: GameDurationSchema,
  /** Why it can't start now, or null. */
  problem: z.string().nullable(),
});
export type SurveyAction = z.infer<typeof SurveyActionSchema>;

/** Every survey level of a body, with its base time and whatever stops it starting now. */
export function surveyActions(
  state: GalaxyState,
  commanderId: string,
  systemId: string,
  body: Body,
  location: LocationProvider,
): SurveyAction[] {
  return SURVEY_LEVEL_KINDS.map((kind) => {
    const level = LEVEL_OF[kind];
    const [lead, support] = DEPARTMENTS[kind];
    const problem = surveyProblem(
      state,
      commanderId,
      level,
      { systemId, bodyId: body.id },
      location,
    );
    return {
      kind,
      name: NAMES[kind],
      level,
      lead,
      support,
      baseDuration: toGameDuration(surveyTime(level, body.radius)),
      problem: problem ?? null,
    };
  });
}

/** One survey level's task kind. */
export function surveyLevelKind(
  kind: SurveyLevelKind,
  location: LocationProvider,
  hooks: SurveyHooks = NO_SURVEY_HOOKS,
): TaskKind {
  const level = LEVEL_OF[kind];
  const [lead, support] = DEPARTMENTS[kind];
  return taskKind({
    id: kind,
    name: NAMES[kind],
    lead,
    support,
    params: SurveyParamsSchema,
    baseDuration: (params, state, commanderId): GameDuration => {
      const found = surveyTarget(state, commanderId, params, location);
      const radius = typeof found === 'string' ? 1 : found.body.radius;
      return toGameDuration(surveyTime(level, radius));
    },
    check: (state, commanderId, params) =>
      surveyProblem(state, commanderId, level, params, location),
    complete: (state, commanderId, task, { now }) => {
      const found = surveyTarget(state, commanderId, task.params, location);
      if (typeof found === 'string') return { state, readouts: { problem: found } };
      const systemId = found.system.system.id;
      const capability = currentCapability(state, commanderId);
      const before =
        systemView(state, commanderId, found.system, location).bodies.get(found.body.id)?.level ??
        0;
      const designation = found.system.designations.bodies.get(found.body.id) ?? found.body.id;
      let next = recordSurvey(state, commanderId, systemId, found.body.id, level, capability);
      const events: EventInput[] = [];
      // The first Commander to complete any survey of the body may name it (AR-0141).
      const right = grantNamingRight(
        next,
        commanderId,
        { systemId, bodyId: found.body.id, designation },
        now,
      );
      next = right.state;
      events.push(...right.events);
      if (level === 3) {
        const landed = hooks.landed(next, commanderId, { systemId, bodyId: found.body.id, now });
        next = landed.state;
        events.push(...landed.events);
      }
      // Finds roll once per level: only the levels this survey raises the body through (AR-0136).
      const finds = surveyFinds(next, commanderId, found.system, found.body, before, level);
      const outcome = applyFinds(next, commanderId, finds, hooks.finds, now);
      next = outcome.state;
      events.push(...outcome.events);
      const charted = hooks.surveyed(next, commanderId, { systemId, bodyId: found.body.id, now });
      next = charted.state;
      events.push(...charted.events);
      return {
        state: next,
        readouts: {
          systemId,
          bodyId: found.body.id,
          designation,
          level: level as SurveyLevel,
          capability,
          ...surveyHint(found, level),
          finds: finds.map((f) => ({ kind: f.kind, line: f.line })),
        },
        events,
      };
    },
  });
}

/** Every survey level's task kind. */
export function surveyLevelKinds(
  location: LocationProvider,
  hooks: SurveyHooks = NO_SURVEY_HOOKS,
): TaskKind[] {
  return SURVEY_LEVEL_KINDS.map((kind) => surveyLevelKind(kind, location, hooks));
}

/**
 * A readout's hint at what the next level might find (0054; readouts shape the next move): after
 * an orbital scan, whether there are signals worth a closer look; after a detailed survey, whether
 * life or landing sites wait on the ground.
 */
function surveyHint(found: SurveyTarget, level: 1 | 2 | 3): { readonly hint: string | null } {
  if (level === 3) return { hint: null };
  const detail = found.system.bodyDetail(found.body.id);
  if (level === 1) {
    const signals = detail?.deposits.length ?? 0;
    if (signals === 0) return { hint: 'Few signals: a detailed survey may find little here.' };
    return {
      hint:
        signals >= 4
          ? 'Strong signals below: a detailed survey should map several deposits.'
          : 'Some signals below: a detailed survey may map a deposit or two.',
    };
  }
  const surface = found.system.detail.physics.get(found.body.id)?.surface === true;
  if (!surface) return { hint: 'There is nowhere to land: a ground survey can’t go further.' };
  return { hint: 'A ground survey would pin down the deposits and find what lives here.' };
}
