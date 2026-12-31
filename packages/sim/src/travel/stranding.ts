// Stranding (AR-0151; 0022, 0062, 0086): a vessel with a working drive that can't afford the
// shortest jump out of its system. It's never permanent: residual ore always yields enough NT-9 for
// one short jump, slowly, and distress beacons (E31) call for help.

import { z } from 'zod';
import type { GalaxyState } from '../galaxy/index.js';
import { availableNutrillium } from '../nutrillium/index.js';
import { distance } from '../space/shape.js';
import { galaxyOf, systemById } from '../survey/index.js';
import { GameDurationSchema } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { jumpDriveRepaired, jumpRange } from './drive.js';
import { cheapestJump, jumpTableCost } from './jump-table.js';
import { crudeNt9, residualOreAt } from './residual.js';
import { vesselOf } from './vessel.js';

export const STRANDED_EVENT = 'stranded';

/** What later systems add to the ways out. */
export interface StrandingHooks {
  /** Whether a distress beacon can be sent now (E31). */
  readonly distressBeacon: (state: GalaxyState, commanderId: string) => boolean;
}

/** Until distress beacons arrive (E31), residual ore is the only way out. */
export const NO_STRANDING_HOOKS: StrandingHooks = Object.freeze({ distressBeacon: () => false });

export const WayOutSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('residual-ore'),
    /** kg of residual ore here now, and the floor it regrows to. */
    ore: z.number().min(0),
    floor: z.number().positive(),
    /** NT-9 one full batch yields, and how long a batch takes (before crew, heads and morale). */
    batchNt9: z.number().positive(),
    batchTime: GameDurationSchema,
  }),
  z.strictObject({ kind: z.literal('distress-beacon'), available: z.boolean() }),
]);
export type WayOut = z.infer<typeof WayOutSchema>;

export const StrandedSchema = z.strictObject({
  systemId: z.string(),
  /** NT-9 held, and what the shortest jump out needs. */
  nt9: z.number().min(0),
  needed: z.number().positive(),
  /** The nearest star in range, or null when none is. */
  nearest: z.strictObject({ systemId: z.string(), ly: z.number().min(0) }).nullable(),
  waysOut: z.array(WayOutSchema),
});
export type Stranded = z.infer<typeof StrandedSchema>;

/** The nearest star within the drive's range, or null. */
export function nearestStar(
  state: GalaxyState,
  commanderId: string,
): { readonly systemId: string; readonly ly: number } | null {
  const galaxy = galaxyOf(state);
  const here = systemById(galaxy, vesselOf(state, commanderId).systemId);
  if (here === undefined) return null;
  const range = jumpRange(state, commanderId);
  const nearest = galaxy.field
    .systemsWithin(here.position, range)
    .map((s) => ({ systemId: s.id, ly: distance(s.position, here.position) }))
    .filter((s) => s.systemId !== here.id && s.ly <= range)
    .sort((a, b) => a.ly - b.ly || a.systemId.localeCompare(b.systemId))[0];
  return nearest ?? null;
}

/** Whether the Commander is stranded now, and the ways out; null when they aren't. */
export function strandedOf(
  state: GalaxyState,
  commanderId: string,
  now: number,
  hooks: StrandingHooks = NO_STRANDING_HOOKS,
): Stranded | null {
  // A drive still under repair isn't stranding: the opening arc is the way on.
  if (!jumpDriveRepaired(state, commanderId)) return null;
  const nearest = nearestStar(state, commanderId);
  const needed = nearest === null ? cheapestJump() : jumpTableCost(nearest.ly);
  const nt9 = availableNutrillium(state, commanderId, 'nt-9', now);
  if (nearest !== null && nt9 >= needed) return null;
  const systemId = vesselOf(state, commanderId).systemId;
  const floor = tuning.residualOre.floor.value;
  const { orePerJump } = tuning.residualOre.crude.value;
  const time = tuning.residualOre.batchTime.value;
  return {
    systemId,
    nt9: Math.round(nt9 * 1000) / 1000,
    needed,
    nearest:
      nearest === null
        ? null
        : { systemId: nearest.systemId, ly: Math.round(nearest.ly * 10) / 10 },
    waysOut: [
      {
        kind: 'residual-ore',
        ore: Math.round(residualOreAt(state, systemId, now) * 1000) / 1000,
        floor,
        batchNt9: crudeNt9(orePerJump),
        batchTime: time,
      },
      { kind: 'distress-beacon', available: hooks.distressBeacon(state, commanderId) },
    ],
  };
}
