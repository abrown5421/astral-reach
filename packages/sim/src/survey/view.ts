// The `knowledge` view part (AR-0132; 0100 S1): for each system the Commander knows, its stars and
// the bodies they have found, with only the facts their survey level reveals. Generated facts the
// Commander doesn't know never leave the API: unknown bodies are left out, not hidden.

import { z } from 'zod';
import type { GalaxyState } from '../galaxy/index.js';
import { GameDurationSchema, toGameDuration } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { SurveyActionSchema, surveyActions } from './levels.js';
import { viewPart } from '../views/index.js';
import { estimateAmount, groupThousands, placement } from './estimates.js';
import { galaxyOf, surveyedSystem } from './generation.js';
import { chartsFor, knownStruck } from './charts.js';
import { bodyNaming, canName } from './naming.js';
import { samplesOf } from './samples.js';
import { scanView, ScanViewSchema } from './scan-view.js';
import { bodyKind, knownSystemIds, systemView } from './knowledge.js';
import type { LocationProvider } from './location.js';
import {
  biosphereOf,
  DetailedFactsSchema,
  detailedFacts,
  GroundFactsSchema,
  groundFacts,
  OrbitalFactsSchema,
  orbitalFacts,
} from './reveal.js';
import { SurveyLevelSchema, type SurveyLevel } from './schema.js';
import type { SurveyedSystem } from './generation.js';
import type { Body } from '../space/index.js';

const round = (value: number, places: number): number => {
  const f = 10 ** places;
  return Math.round(value * f) / f;
};

/** A known body: what can be seen of it once found (level 0), and its survey level. */
export const KnownBodySchema = z.strictObject({
  id: z.string(),
  /** The catalog designation (0054), always shown, beside any name. */
  designation: z.string(),
  /** The public name its first surveyor gave it (AR-0141), or null. */
  name: z.string().nullable(),
  /** Whether the viewer holds the naming right and it has no name yet. */
  canName: z.boolean(),
  /** The planet a moon circles; null for planets, belts and comets. */
  parentId: z.string().nullable(),
  kind: z.enum(['planet', 'moon', 'belt', 'comet']),
  /** Distance from the star (AU), or from its planet for a moon. */
  orbit: z.number().nonnegative(),
  orbitalPeriod: GameDurationSchema,
  /** Size in Earth radii, to one decimal: plain to see. */
  radius: z.number().nonnegative(),
  level: SurveyLevelSchema,
  /** The survey capability tier the level was done with (1 while level is 0). */
  capability: z.number().int().min(1),
  /** Level 1 and up: what an orbital scan reads (0054 8b). */
  orbital: OrbitalFactsSchema.nullable(),
  /** Level 2 and up: what a detailed survey maps (0054 8c). */
  detailed: DetailedFactsSchema.nullable(),
  /** Level 3: what a ground survey finds (0054 8d). */
  ground: GroundFactsSchema.nullable(),
  /** The scan-point puzzle's board, once a detailed or ground survey grants points (0078 98a). */
  scan: ScanViewSchema.nullable(),
  /** The survey levels, with their base times and what stops each starting now (AR-0143). */
  surveys: z.array(SurveyActionSchema),
});
export type KnownBody = z.infer<typeof KnownBodySchema>;

export const KnownSystemSchema = z.strictObject({
  id: z.string(),
  /** The star code (ARC-4471). */
  code: z.string(),
  visited: z.boolean(),
  charted: z.boolean(),
  sweeps: z.number().int().min(0),
  stars: z.array(
    z.strictObject({ designation: z.string(), starClass: z.string(), color: z.string() }),
  ),
  bodies: z.array(KnownBodySchema),
});
export type KnownSystem = z.infer<typeof KnownSystemSchema>;

export const KnowledgePartSchema = z.strictObject({
  /** The system the vessel is in. */
  currentSystemId: z.string(),
  /** The vessel's system first, then every other known one. */
  systems: z.array(KnownSystemSchema),
  /** A System Sweep's base time (0100 S2), before crew, heads and morale. */
  sweepDuration: GameDurationSchema,
});
export type KnowledgePart = z.infer<typeof KnowledgePartSchema>;

/** The facts a body's survey level reveals: each level includes those below it. */
function revealed(
  state: GalaxyState,
  commanderId: string,
  system: SurveyedSystem,
  body: Body,
  { level, capability }: { readonly level: SurveyLevel; readonly capability: number },
): Pick<KnownBody, 'orbital' | 'detailed' | 'ground'> {
  const physics = system.detail.physics.get(body.id);
  if (level === 0 || physics === undefined) return { orbital: null, detailed: null, ground: null };
  const orbital = orbitalFacts(body, physics);
  if (level === 1) return { orbital, detailed: null, ground: null };
  const detail = system.bodyDetail(body.id);
  const regions = detail?.regions.regions ?? [];
  const biosphere = biosphereOf(state, system, body, physics);
  const key = { systemId: system.system.id, bodyId: body.id };
  // A deposit struck on its core is known exactly (AR-0139); the rest are estimates.
  const struck =
    samplesOf(state, commanderId, key.systemId, body.id).length === 0 &&
    chartsFor(state, commanderId, key.systemId, body.id).length === 0
      ? []
      : knownStruck(state, commanderId, system, body);
  const detailed = detailedFacts(biosphere, regions, detail?.deposits ?? [], (deposit) => {
    const exact = struck.find((d) => d.id === deposit.id);
    if (exact !== undefined) {
      return {
        low: exact.amount,
        high: exact.amount,
        text: `exactly ${groupThousands(exact.amount)} kg`,
      };
    }
    return estimateAmount(
      deposit.amount,
      level === 2 ? 2 : 3,
      capability,
      placement(state, commanderId, { ...key, depositId: deposit.id }),
    );
  });
  if (level === 2) return { orbital, detailed, ground: null };
  return {
    orbital,
    detailed,
    ground: groundFacts(state, system, body, physics, biosphere, regions),
  };
}

/** Builds the `knowledge` part for a Commander. */
export function knowledgePart(
  state: GalaxyState,
  commanderId: string,
  location: LocationProvider,
): KnowledgePart {
  const galaxy = galaxyOf(state);
  const systems: KnownSystem[] = [];
  for (const systemId of knownSystemIds(state, commanderId, location)) {
    const system = surveyedSystem(galaxy, systemId);
    if (system === undefined) continue;
    const known = systemView(state, commanderId, system, location);
    const { primary, companions } = system.detail.stars;
    systems.push({
      id: systemId,
      code: system.designations.code,
      visited: known.visited,
      charted: known.charted,
      sweeps: known.sweeps,
      stars: [primary, ...companions].map((star, i) => ({
        designation: system.designations.stars[i] ?? system.designations.code,
        starClass: star.starClass,
        color: star.color,
      })),
      bodies: system.bodies.flatMap((body) => {
        const knowledge = known.bodies.get(body.id);
        if (knowledge === undefined) return [];
        const naming = bodyNaming(state, systemId, body.id);
        return [
          {
            id: body.id,
            designation: system.designations.bodies.get(body.id) ?? body.id,
            name: naming.name,
            canName: canName(naming, commanderId),
            parentId: body.parentId,
            kind: bodyKind(body),
            orbit: round(body.orbit, 3),
            orbitalPeriod: body.orbitalPeriod,
            radius: round(body.radius, 1),
            level: knowledge.level,
            capability: knowledge.capability,
            ...revealed(state, commanderId, system, body, knowledge),
            scan: scanView(state, commanderId, system, body, knowledge.level, location),
            surveys: surveyActions(state, commanderId, systemId, body, location),
          },
        ];
      }),
    });
  }
  return {
    currentSystemId: location.locate(state, commanderId).systemId,
    systems,
    sweepDuration: toGameDuration(tuning.surveying.sweepTime.value),
  };
}

/** The `knowledge` view part, reading the vessel's location from `location`. */
export function knowledgeViewPart(location: LocationProvider) {
  return viewPart(KnowledgePartSchema, (state, commanderId) =>
    knowledgePart(state, commanderId, location),
  );
}
