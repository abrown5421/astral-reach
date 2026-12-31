// The travel view part (AR-0148): where the vessel is, the course under way, and every found body
// in the system with the trip there on NT-8 and on the Conventional Thrusters.

import { z } from 'zod';
import type { GalaxyState } from '../galaxy/index.js';
import { availableNutrillium } from '../nutrillium/index.js';
import { galaxyOf, surveyedSystem, systemView, type LocationProvider } from '../survey/index.js';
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
import { courseUnderWay, VESSEL_LOCATION, vesselOf } from './vessel.js';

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

export const TravelPartSchema = z.strictObject({
  systemId: z.string(),
  /** The body the vessel orbits; null while under way or holding near the stars. */
  bodyId: z.string().nullable(),
  underWay: z
    .strictObject({ bodyId: z.string(), drive: DriveSchema, endsAt: RealTimestampSchema })
    .nullable(),
  destinations: z.array(DestinationSchema),
});
export type TravelPart = z.infer<typeof TravelPartSchema>;

const round3 = (n: number) => Math.round(n * 1000) / 1000;

export function travelPart(
  state: GalaxyState,
  commanderId: string,
  now: number,
  location: LocationProvider = VESSEL_LOCATION,
  hooks: CourseHooks = NO_COURSE_HOOKS,
): TravelPart {
  const vessel = vesselOf(state, commanderId);
  const course = courseUnderWay(state, commanderId);
  const params = course === undefined ? undefined : PlotCourseParamsSchema.parse(course.params);
  const system = surveyedSystem(galaxyOf(state), vessel.systemId);
  const known = system === undefined ? undefined : systemView(state, commanderId, system, location);
  const nt8 = availableNutrillium(state, commanderId, 'nt-8', now);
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
  return {
    systemId: vessel.systemId,
    bodyId: course === undefined ? vessel.bodyId : null,
    underWay:
      course === undefined || params === undefined
        ? null
        : { bodyId: params.bodyId, drive: params.drive, endsAt: course.endsAt },
    destinations,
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
