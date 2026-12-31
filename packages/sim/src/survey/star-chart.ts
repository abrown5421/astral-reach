// The local star chart (AR-0142; 0100 S8, 0066, 0045): from milestone 2 (the `local-star-chart`
// unlock), the Vessel stage has a map of the stars within jump range, each with its star type and
// distance, so the jump stages have somewhere to aim. The chart lists stars only: a system's large
// planets become known on arrival or from a traded Survey Chart (the knowledge model, AR-0132).
//
// Jump range reads from a provider until travel (E14) sets it: the stand-in is the stage-one range,
// the distance every arrival system is guaranteed a neighbor within (0056 38i).

import { z } from 'zod';
import type { GalaxyState } from '../galaxy/index.js';
import { isUnlocked } from '../milestones/index.js';
import { distance } from '../space/shape.js';
import { tuning } from '../tuning/index.js';
import { viewPart } from '../views/index.js';
import { galaxyOf, systemById } from './generation.js';
import { knowledgeOf, storedSystem } from './knowledge.js';
import type { LocationProvider } from './location.js';

/** The unlock that shows the chart (milestone 2, Survey). */
export const LOCAL_STAR_CHART_UNLOCK = 'local-star-chart';

/** How far the vessel can jump now, in light-years. */
export interface JumpRangeProvider {
  readonly range: (state: GalaxyState, commanderId: string) => number;
}

/** Until travel (E14): the stage-one jump range for everyone. */
export const STAND_IN_JUMP_RANGE: JumpRangeProvider = Object.freeze({
  range: () => tuning.generation.stageOneRange.value,
});

export const ChartedStarSchema = z.strictObject({
  systemId: z.string(),
  /** The star code (ARC-4471). */
  code: z.string(),
  /** The primary star's class and color: the star type. */
  starClass: z.string(),
  color: z.string(),
  /** Companion stars beside the primary. */
  companions: z.number().int().min(0),
  /** Light-years from the vessel's system, to one decimal. */
  distance: z.number().nonnegative(),
  /** Where it lies from the vessel's system, in light-years (for drawing the chart). */
  offset: z.strictObject({ x: z.number(), y: z.number() }),
  visited: z.boolean(),
  charted: z.boolean(),
});
export type ChartedStar = z.infer<typeof ChartedStarSchema>;

export const StarChartPartSchema = z
  .strictObject({
    /** The system the chart is centered on: the vessel's. */
    fromSystemId: z.string(),
    /** The jump range it shows, in light-years. */
    range: z.number().positive(),
    /** The stars in range, nearest first. */
    stars: z.array(ChartedStarSchema),
  })
  .nullable();
export type StarChartPart = z.infer<typeof StarChartPartSchema>;

const round1 = (value: number): number => Math.round(value * 10) / 10;

/** The Commander's local star chart, or null before milestone 2. */
export function localStarChart(
  state: GalaxyState,
  commanderId: string,
  location: LocationProvider,
  jumpRange: JumpRangeProvider = STAND_IN_JUMP_RANGE,
): StarChartPart {
  if (!isUnlocked(state, commanderId, LOCAL_STAR_CHART_UNLOCK)) return null;
  const galaxy = galaxyOf(state);
  const fromSystemId = location.locate(state, commanderId).systemId;
  const from = systemById(galaxy, fromSystemId);
  if (from === undefined) return null;
  const range = jumpRange.range(state, commanderId);
  const knowledge = knowledgeOf(state, commanderId);
  const stars = galaxy.field
    .systemsWithin(from.position, range)
    .map((system) => ({ system, ly: distance(system.position, from.position) }))
    .filter(({ system, ly }) => system.id !== from.id && ly <= range)
    .sort((a, b) => a.ly - b.ly || a.system.id.localeCompare(b.system.id))
    .map(({ system, ly }): ChartedStar => {
      const { primary, companions } = galaxy.system(system).stars;
      const stored = storedSystem(knowledge, system.id);
      return {
        systemId: system.id,
        code: galaxy.designations(system).code,
        starClass: primary.starClass,
        color: primary.color,
        companions: companions.length,
        distance: round1(ly),
        offset: {
          x: round1(system.position.x - from.position.x),
          y: round1(system.position.y - from.position.y),
        },
        visited: stored.visited,
        charted: stored.charted,
      };
    });
  return { fromSystemId, range, stars };
}

/** The `starChart` view part: the local star chart, or null before milestone 2. */
export function starChartViewPart(
  location: LocationProvider,
  jumpRange: JumpRangeProvider = STAND_IN_JUMP_RANGE,
) {
  return viewPart(StarChartPartSchema, (state, commanderId) =>
    localStarChart(state, commanderId, location, jumpRange),
  );
}
