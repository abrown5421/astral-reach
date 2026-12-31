// The vessel's place in space (AR-0148; travel.md): the system it's in and the body it orbits.

import { z } from 'zod';

/**
 * How the vessel crosses a system: NT-8 at about 75% of light speed, paid from the AU table
 * (A.R.I. Standard Navigation), or the fuel-free Conventional Thrusters, taking days (0062 92c).
 */
export const DRIVES = ['nt-8', 'conventional-thrusters'] as const;
export const DriveSchema = z.enum(DRIVES);
export type Drive = z.infer<typeof DriveSchema>;

/** Where a Commander's vessel is: a system, and the body it orbits (null: holding near the stars). */
export const VesselSchema = z.strictObject({
  systemId: z.string().min(1),
  bodyId: z.string().min(1).nullable(),
});
export type Vessel = z.infer<typeof VesselSchema>;
