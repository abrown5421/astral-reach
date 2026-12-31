// The travel view part (AR-0148, AR-0150): where the vessel is, the course or jump under way, every
// found body in the system with the trip there on NT-8 and on the Conventional Thrusters, and every
// star within jump range with the jump's preview.

import { z } from 'zod';
import type { GalaxyState } from '../galaxy/index.js';
import { availableNutrillium } from '../nutrillium/index.js';
import {
  galaxyOf,
  surveyedSystem,
  systemById,
  systemView,
  type LocationProvider,
} from '../survey/index.js';
import { distance } from '../space/shape.js';
import { GameDurationSchema, RealTimestampSchema } from '../time/index.js';
import { viewPart } from '../views/index.js';
import {
  courseProblem,
  courseTime,
  courseTo,
  NO_COURSE_HOOKS,
  PlotCourseParamsSchema,
  type CourseHooks,
} from './course.js';
import { DriveSchema } from './schema.js';
import { jumpRange } from './drive.js';
import { residualOreAt, residualProblem } from './residual.js';
import { StrandedSchema, strandedOf } from './stranding.js';
import { tuning } from '../tuning/index.js';
import { jumpProblem, JumpParamsSchema, jumpTo, NO_JUMP_HOOKS, type JumpHooks } from './jump.js';
import { courseUnderWay, JUMP, underWay, VESSEL_LOCATION, vesselOf } from './vessel.js';

export const DestinationSchema = z.strictObject({
  bodyId: z.string(),
  designation: z.string(),
  au: z.number().min(0),
  /** NT-8 for the trip (the table's price, or a Route's if lower) and the time it takes. */
  nt8: z.number().min(0),
  nt8Time: GameDurationSchema,
  /** The Conventional Thrusters' time: no NT-8 (0062 92c). */
  thrusterTime: GameDurationSchema,
  /** Why no course can start there now, or null. */
  problem: z.string().nullable(),
  /** Whether there's NT-8 enough to fly there on it. */
  affordable: z.boolean(),
});

export const JumpPreviewSchema = z.strictObject({
  systemId: z.string(),
  code: z.string(),
  /** Light-years, to one decimal. */
  ly: z.number().min(0),
  /** NT-9 for the jump (the table's price, or a Route's if lower) and what would be left after. */
  nt9: z.number().min(0),
  left: z.number().min(0),
  /** The chance something goes wrong: 0 with A.R.I. Standard Navigation. */
  risk: z.number().min(0).max(1),
  /** A stranding warning when what's left is less than any jump, or null. */
  warning: z.string().nullable(),
  /** Why the jump can't start now, or null. */
  problem: z.string().nullable(),
  /** Whether there's NT-9 enough for it. */
  affordable: z.boolean(),
});

export const TravelPartSchema = z.strictObject({
  systemId: z.string(),
  /** The body the vessel orbits; null while under way or holding near the stars. */
  bodyId: z.string().nullable(),
  underWay: z
    .strictObject({
      taskId: z.string(),
      bodyId: z.string(),
      drive: DriveSchema,
      endsAt: RealTimestampSchema,
    })
    .nullable(),
  destinations: z.array(DestinationSchema),
  /** The jump under way, cancellable until it fires. */
  jumping: z
    .strictObject({ taskId: z.string(), systemId: z.string(), endsAt: RealTimestampSchema })
    .nullable(),
  /** Every star within the drive's range that Telemetry can plot a jump to, nearest first. */
  jumps: z.array(JumpPreviewSchema),
  /** The system's residual ore now (kg) and the floor it regrows to (AR-0151). */
  residualOre: z.strictObject({
    kg: z.number().min(0),
    floor: z.number().positive(),
    /** Why it can't be refined now, or null. */
    problem: z.string().nullable(),
  }),
  /** Stranded: too little NT-9 for the shortest jump out, with the ways out; null when not. */
  stranded: StrandedSchema.nullable(),
});
export type TravelPart = z.infer<typeof TravelPartSchema>;

const round3 = (n: number) => Math.round(n * 1000) / 1000;

export function travelPart(
  state: GalaxyState,
  commanderId: string,
  now: number,
  location: LocationProvider = VESSEL_LOCATION,
  hooks: CourseHooks = NO_COURSE_HOOKS,
  jumpHooks: JumpHooks = NO_JUMP_HOOKS,
): TravelPart {
  const vessel = vesselOf(state, commanderId);
  const course = courseUnderWay(state, commanderId);
  const params = course === undefined ? undefined : PlotCourseParamsSchema.parse(course.params);
  const system = surveyedSystem(galaxyOf(state), vessel.systemId);
  const known = system === undefined ? undefined : systemView(state, commanderId, system, location);
  const nt8 = availableNutrillium(state, commanderId, 'nt-8', now);
  const nt9 = availableNutrillium(state, commanderId, 'nt-9', now);
  const destinations = (system?.bodies ?? [])
    .filter((b) => known?.bodies.has(b.id) === true && b.id !== vessel.bodyId)
    .flatMap((b) => {
      const to = courseTo(state, commanderId, b.id, location, hooks);
      if (typeof to === 'string') return [];
      return [
        {
          bodyId: b.id,
          designation: to.designation,
          au: round3(to.au),
          nt8: to.nt8,
          nt8Time: courseTime(to.au, 'nt-8'),
          thrusterTime: courseTime(to.au, 'conventional-thrusters'),
          problem: courseProblem(state, commanderId, to) ?? null,
          affordable: nt8 >= to.nt8,
        },
      ];
    });
  const jump = underWay(state, commanderId);
  const jumping = jump?.kind === JUMP ? JumpParamsSchema.parse(jump.params) : undefined;
  const galaxy = galaxyOf(state);
  const here = systemById(galaxy, vessel.systemId);
  const range = jumpRange(state, commanderId);
  const jumps =
    here === undefined
      ? []
      : galaxy.field
          .systemsWithin(here.position, range)
          .map((s) => ({ s, ly: distance(s.position, here.position) }))
          .filter(({ s, ly }) => s.id !== here.id && ly <= range)
          .sort((a, b) => a.ly - b.ly || a.s.id.localeCompare(b.s.id))
          .flatMap(({ s }) => {
            const plan = jumpTo(state, commanderId, s.id, now, jumpHooks);
            if (typeof plan === 'string') return [];
            return [
              {
                systemId: plan.to,
                code: plan.code,
                ly: Math.round(plan.ly * 10) / 10,
                nt9: plan.nt9,
                left: plan.left,
                risk: plan.risk,
                warning: plan.warning,
                problem: jumpProblem(state, commanderId, plan) ?? null,
                affordable: nt9 >= plan.nt9,
              },
            ];
          });
  return {
    systemId: vessel.systemId,
    bodyId: jump === undefined ? vessel.bodyId : null,
    underWay:
      course === undefined || params === undefined
        ? null
        : { taskId: course.id, bodyId: params.bodyId, drive: params.drive, endsAt: course.endsAt },
    destinations,
    jumping:
      jump === undefined || jumping === undefined
        ? null
        : { taskId: jump.id, systemId: jumping.systemId, endsAt: jump.endsAt },
    jumps,
    residualOre: {
      kg: Math.round(residualOreAt(state, vessel.systemId, now) * 1000) / 1000,
      floor: tuning.residualOre.floor.value,
      problem: residualProblem(state, commanderId) ?? null,
    },
    stranded: strandedOf(state, commanderId, now),
  };
}

/** The `travel` view part. */
export function travelViewPart(
  location: LocationProvider = VESSEL_LOCATION,
  hooks: CourseHooks = NO_COURSE_HOOKS,
) {
  return viewPart(TravelPartSchema, (state, commanderId, now) =>
    travelPart(state, commanderId, now, location, hooks),
  );
}
