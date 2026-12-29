// A galaxy's spatial generation in one place (AR-0079): the entry point a generator version bundles.
// Everything is lazy and cached for the life of the object, so make one per request; nothing here
// is stored (CLAUDE.md architecture rule 6).

import type { Seed } from '../rng/index.js';
import { arrivalDeposits } from './arrival.js';
import { generateSystemDeposits, type BodyDetail } from './deposits.js';
import { bodyDesignations, starCode, starDesignations } from './designations.js';
import {
  distanceToNearestStart,
  generateGalaxyShape,
  type GalaxyShape,
  type GenerationTools,
} from './shape.js';
import { createSiteMap, type SiteMap } from './sites.js';
import { createStarField, type StarField, type StarSystem } from './stars.js';
import { generateStartingRegions, type StartingRegion } from './starts.js';
import { generateSystemDetail, type SystemDetail } from './system-detail.js';

export interface GalaxyGeneration {
  readonly seed: Seed;
  readonly shape: GalaxyShape;
  readonly field: StarField;
  /** The 25 starting regions (generated on first use: about half a second). */
  readonly starts: () => readonly StartingRegion[];
  /** The galaxy's Sites (needs the starting regions). */
  readonly sites: () => SiteMap;
  /** True for the 25 arrival systems. */
  readonly isArrival: (system: StarSystem) => boolean;
  /** A system's seed, stars, bodies and physics. */
  readonly system: (system: StarSystem) => SystemDetail;
  /** Every body's regions and deposits; an arrival system's include its guarantee top-ups. */
  readonly bodies: (system: StarSystem) => ReadonlyMap<string, BodyDetail>;
  /** Catalog Designations: the star code, the stars and every body. */
  readonly designations: (system: StarSystem) => {
    readonly code: string;
    readonly stars: readonly string[];
    readonly bodies: ReadonlyMap<string, string>;
  };
}

export function createGalaxyGeneration(galaxySeed: Seed, tools: GenerationTools): GalaxyGeneration {
  const shape = generateGalaxyShape(galaxySeed, tools);
  const field = createStarField(galaxySeed, tools, shape);
  let starts: readonly StartingRegion[] | undefined;
  let sites: SiteMap | undefined;
  let arrivals: ReadonlySet<string> | undefined;
  const details = new Map<string, SystemDetail>();

  const getStarts = () => (starts ??= generateStartingRegions(galaxySeed, tools, shape, field));
  const isArrival = (system: StarSystem) =>
    (arrivals ??= new Set(getStarts().map((r) => r.arrivalSystemId))).has(system.id);
  const system = (s: StarSystem): SystemDetail => {
    let detail = details.get(s.id);
    if (detail === undefined) {
      detail = generateSystemDetail(galaxySeed, tools, s);
      details.set(s.id, detail);
    }
    return detail;
  };

  return {
    seed: galaxySeed,
    shape,
    field,
    starts: getStarts,
    sites: () => (sites ??= createSiteMap(galaxySeed, tools, shape, field, getStarts())),
    isArrival,
    system,
    bodies: (s) => {
      const detail = system(s);
      const distanceToStart = distanceToNearestStart(shape, s.position);
      return isArrival(s)
        ? arrivalDeposits(tools, detail, distanceToStart).bodies
        : generateSystemDeposits(
            detail.seed,
            tools,
            detail.stars,
            detail.planets,
            detail.physics,
            distanceToStart,
          );
    },
    designations: (s) => {
      const detail = system(s);
      const code = starCode(shape.params, s.id);
      return {
        code,
        stars: starDesignations(code, detail.stars),
        bodies: bodyDesignations(code, detail.planets),
      };
    },
  };
}
