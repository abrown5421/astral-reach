// Plotting a course (AR-0148; 0017, 0101, 0062 92c): a joint task, Telemetry plotting and
// Engineering executing, that moves the vessel to a found body in its system.
//
// On NT-8 the trip costs the AU table's price (A.R.I. Standard Navigation) and takes minutes; on
// the Conventional Thrusters it costs nothing and takes hours to days (about 1–3 real days across
// a system), so no Commander is ever stuck at a body. A Route (E22) can lower the NT-8 cost through
// the hook, never raise it. The NT-8 is taken when the course starts and given back if it's
// cancelled, the vessel staying where it was.

import { z } from 'zod';
import { taskKind, type TaskKind } from '../departments/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { NUTRILLIUM_INPUT_KIND } from '../nutrillium/index.js';
import {
  galaxyOf,
  surveyedSystem,
  surveyTarget,
  type LocationProvider,
  type SurveyedSystem,
} from '../survey/index.js';
import type { Body } from '../space/index.js';
import { nt8Time, tableCost, thrusterTime, tripAu } from './distance.js';
import { DriveSchema } from './schema.js';
import {
  AT_BODY_TASK_KINDS,
  courseUnderWay,
  PLOT_COURSE,
  VESSEL_LOCATION,
  vesselOf,
  withVessel,
} from './vessel.js';
import { tasksOf } from '../departments/index.js';
import type { GameDuration } from '../time/index.js';

export const PlotCourseParamsSchema = z.strictObject({
  bodyId: z.string().min(1),
  drive: DriveSchema.default('nt-8'),
});

/** A trip within one system. */
export interface Trip {
  readonly systemId: string;
  /** Where the vessel starts: a body, or null when holding near the stars. */
  readonly from: string | null;
  readonly to: string;
  readonly au: number;
  /** NT-8 at the table's price (A.R.I. Standard Navigation): the ceiling. */
  readonly table: number;
}

/** What later systems change about courses. */
export interface CourseHooks {
  /** A Route's NT-8 for the trip (gravity assists, transfer windows; E22), if it has one. */
  readonly routeCost?: (state: GalaxyState, commanderId: string, trip: Trip) => number | undefined;
}

export const NO_COURSE_HOOKS: CourseHooks = Object.freeze({});

/** A course the vessel could fly now, with its distance and costs. */
export interface Course extends Trip {
  readonly system: SurveyedSystem;
  readonly body: Body;
  readonly designation: string;
  /** NT-8 for the trip: the table's price, or a Route's if lower. */
  readonly nt8: number;
}

/** The course to a body, or why there's no such course from here. */
export function courseTo(
  state: GalaxyState,
  commanderId: string,
  bodyId: string,
  location: LocationProvider = VESSEL_LOCATION,
  hooks: CourseHooks = NO_COURSE_HOOKS,
): Course | string {
  const target = surveyTarget(state, commanderId, { bodyId }, location);
  if (typeof target === 'string') return target;
  const { system, body } = target;
  const from = vesselOf(state, commanderId).bodyId;
  const au = from === body.id ? 0 : tripAu(system.bodies, from, body.id);
  const table = tableCost(au);
  const trip: Trip = { systemId: system.system.id, from, to: body.id, au, table };
  const route = hooks.routeCost?.(state, commanderId, trip);
  return {
    ...trip,
    system,
    body,
    designation: system.designations.bodies.get(body.id) ?? body.id,
    nt8: route === undefined ? table : Math.min(table, Math.max(0, route)),
  };
}

/** Why a course to a body can't start now, or undefined if it can. */
export function courseProblem(
  state: GalaxyState,
  commanderId: string,
  course: Course | string,
): string | undefined {
  if (typeof course === 'string') return course;
  if (courseUnderWay(state, commanderId) !== undefined) return 'The vessel is already under way.';
  if (course.from === course.body.id)
    return `The vessel is already orbiting ${course.designation}.`;
  const working = tasksOf(state, commanderId).running.some((t) =>
    AT_BODY_TASK_KINDS.includes(t.kind),
  );
  if (working) return 'Finish or cancel the work at this body first.';
  return undefined;
}

/** How long a course takes on a drive, before crew, heads and morale. */
export function courseTime(au: number, drive: z.output<typeof DriveSchema>): GameDuration {
  return drive === 'nt-8' ? nt8Time(au) : thrusterTime(au);
}

/** The `plot-course` task kind: Engineering leads (it executes), Telemetry supports (it plots). */
export function plotCourseKind(
  location: LocationProvider = VESSEL_LOCATION,
  hooks: CourseHooks = NO_COURSE_HOOKS,
): TaskKind {
  const course = (state: GalaxyState, commanderId: string, bodyId: string) =>
    courseTo(state, commanderId, bodyId, location, hooks);
  return taskKind({
    id: PLOT_COURSE,
    name: 'Plot Course',
    lead: 'engineering',
    support: 'telemetry',
    params: PlotCourseParamsSchema,
    baseDuration: ({ bodyId, drive }, state, commanderId) => {
      const found = course(state, commanderId, bodyId);
      return courseTime(typeof found === 'string' ? 0 : found.au, drive);
    },
    inputs: (state, commanderId, { bodyId, drive }) => {
      const found = course(state, commanderId, bodyId);
      if (drive !== 'nt-8' || typeof found === 'string' || found.nt8 <= 0) return [];
      return [{ kind: NUTRILLIUM_INPUT_KIND, id: 'nt-8', amount: found.nt8 }];
    },
    check: (state, commanderId, { bodyId }) =>
      courseProblem(state, commanderId, course(state, commanderId, bodyId)),
    complete: (state, commanderId, task) => {
      const { bodyId, drive } = task.params;
      const vessel = vesselOf(state, commanderId);
      const system = surveyedSystem(galaxyOf(state), vessel.systemId);
      const designation = system?.designations.bodies.get(bodyId) ?? bodyId;
      const au =
        system === undefined || vessel.bodyId === bodyId
          ? 0
          : tripAu(system.bodies, vessel.bodyId, bodyId);
      const nt8 = task.inputs
        .filter((i) => i.kind === NUTRILLIUM_INPUT_KIND && i.id === 'nt-8')
        .reduce((sum, i) => sum + i.amount, 0);
      return {
        state: withVessel(state, commanderId, { systemId: vessel.systemId, bodyId }),
        readouts: {
          arrived: bodyId,
          designation,
          drive,
          au: Math.round(au * 1000) / 1000,
          nt8,
        },
      };
    },
  });
}
