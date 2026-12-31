// The System Sweep (AR-0133; 0100 S2, 0054 8a): a Telemetry task, about an hour, run from anywhere
// in the system. It reveals every moon and belt; each small body not yet found (the planets too
// small to see on arrival, and comets) turns up with odds that rise with Telemetry's level.
//
// Small bodies are tried in an order seeded per Commander and system, and each sweep rolls from its
// own stream, so results are deterministic and repeat sweeps find more. A sweep that would find
// nothing finds the next small body in that order instead, so sweeping always ends with every one
// found.

import { z } from 'zod';
import { departmentsOf } from '../departments/access.js';
import { taskKind, type TaskKind } from '../departments/tasks.js';
import type { GalaxyState } from '../galaxy/index.js';
import { toGameDuration } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import type { Body } from '../space/index.js';
import { galaxyOf, surveyRng, surveyedSystem, type SurveyedSystem } from './generation.js';
import {
  bodyKind,
  knowledgeOf,
  recordFound,
  storedSystem,
  systemView,
  updateSystem,
} from './knowledge.js';
import type { LocationProvider } from './location.js';

export const SYSTEM_SWEEP = 'system-sweep';

/** A small body: a planet too small to be seen on arrival, or a comet (0054 8a). */
export function isSmallBody(body: Body): boolean {
  if (body.type === 'comet') return true;
  return body.parentId === null && body.type !== 'asteroid-belt' && !body.knownOnArrival;
}

/** Moons and belts: every sweep reveals them all. */
const isMoonOrBelt = (body: Body) => body.parentId !== null || body.type === 'asteroid-belt';

/** The chance each sweep finds each remaining small body, from Telemetry's level (Q105). */
export function smallBodyOdds(telemetryLevel: number): number {
  const odds = tuning.surveying.smallBodyOdds.value;
  return odds[Math.min(Math.max(telemetryLevel, 1), odds.length) - 1] as number;
}

/** The small bodies in the order sweeps try them, seeded per Commander and system. */
export function sweepOrder(
  state: GalaxyState,
  commanderId: string,
  system: SurveyedSystem,
): Body[] {
  const rng = surveyRng(state, 'sweep-order', `${commanderId}/${system.system.id}`);
  return rng.shuffle(system.bodies.filter(isSmallBody));
}

export interface SweepResult {
  readonly state: GalaxyState;
  /** Bodies found by this sweep, in system order. */
  readonly found: readonly Body[];
  /** Whether small bodies still remain to be found. */
  readonly moreMayRemain: boolean;
}

/** Runs one sweep of a system for a Commander at Telemetry level `level`. */
export function sweepSystem(
  state: GalaxyState,
  commanderId: string,
  system: SurveyedSystem,
  location: LocationProvider,
  level: number,
): SweepResult {
  const systemId = system.system.id;
  const known = systemView(state, commanderId, system, location).bodies;
  const sweep = storedSystem(knowledgeOf(state, commanderId), systemId).sweeps;
  const rng = surveyRng(state, 'sweep', `${commanderId}/${systemId}/${String(sweep)}`);
  const odds = smallBodyOdds(level);
  const remaining = sweepOrder(state, commanderId, system).filter((b) => !known.has(b.id));
  const caught = new Set(remaining.filter(() => rng.chance(odds)).map((b) => b.id));
  const [first] = remaining;
  if (caught.size === 0 && first !== undefined) caught.add(first.id);
  // A moon's orbit gives its planet away: finding a moon finds the planet too (AR-0145).
  const parents = new Set(
    system.bodies.filter((b) => !known.has(b.id) && b.parentId !== null).map((b) => b.parentId),
  );
  const found = system.bodies.filter(
    (b) => !known.has(b.id) && (isMoonOrBelt(b) || caught.has(b.id) || parents.has(b.id)),
  );
  const foundIds = new Set(found.map((b) => b.id));
  let next = recordFound(
    state,
    commanderId,
    systemId,
    found.map((b) => b.id),
  );
  next = updateSystem(next, commanderId, systemId, (s) => ({ ...s, sweeps: s.sweeps + 1 }));
  return { state: next, found, moreMayRemain: remaining.some((b) => !foundIds.has(b.id)) };
}

const SweepParamsSchema = z.strictObject({
  /** The system to sweep: the one the vessel is in (the default). */
  systemId: z.string().min(1).optional(),
});

/** The System Sweep task kind, reading where the vessel is from `location`. */
export function systemSweepKind(location: LocationProvider): TaskKind {
  return taskKind({
    id: SYSTEM_SWEEP,
    name: 'System Sweep',
    lead: 'telemetry',
    params: SweepParamsSchema,
    baseDuration: () => toGameDuration(tuning.surveying.sweepTime.value),
    check: (state, commanderId, { systemId }) =>
      systemId === undefined || location.locate(state, commanderId).systemId === systemId
        ? undefined
        : 'The vessel must be in a system to sweep it.',
    complete: (state, commanderId, task) => {
      const systemId = task.params.systemId ?? location.locate(state, commanderId).systemId;
      const system = surveyedSystem(galaxyOf(state), systemId);
      if (system === undefined) return { state, readouts: {} };
      const level = departmentsOf(state, commanderId)?.telemetry.level ?? 1;
      const result = sweepSystem(state, commanderId, system, location, level);
      return {
        state: result.state,
        readouts: {
          systemId: system.system.id,
          found: result.found.map((b) => ({
            id: b.id,
            designation: system.designations.bodies.get(b.id) ?? b.id,
            kind: bodyKind(b),
          })),
          moreMayRemain: result.moreMayRemain,
        },
      };
    },
  });
}
