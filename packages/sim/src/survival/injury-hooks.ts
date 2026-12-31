// Where injuries come from (AR-0167; 0041 79c): the hooks other systems call, wired to `injure`.
//
// | Source                        | Who                  | Severity           |
// |-------------------------------|----------------------|--------------------|
// | containment incident (AR-0146) | Engineering         | tuned (serious)    |
// | refining accident (AR-0159)   | Mining and Refining  | tuned (serious)    |
// | hazardous landing (AR-0134)   | Tactical (the party) | minor, or serious with 2+ hazards |
// | dangerous prey (AR-0166)      | Hunting              | serious            |
// | toxic meat (AR-0166)          | anyone (largest departments) | minor      |

import type { GalaxyState } from '../galaxy/index.js';
import type { NutrilliumHooks } from '../nutrillium/index.js';
import type { Hazard } from '../space/index.js';
import { galaxyOf, landingSites, surveyedSystem, surveyRng } from '../survey/index.js';
import type { SurveyHooks } from '../survey/index.js';
import { tuning } from '../tuning/index.js';
import type { HuntHooks } from './hunting.js';
import { injure } from './injuries.js';

/** Hazards that hurt a landing party (heat, cold, radiation, unstable ground). */
const HARMFUL: ReadonlySet<Hazard> = new Set([
  'radiation',
  'extreme-heat',
  'extreme-cold',
  'quakes',
  'cave-ins',
]);

/** Containment incidents injure Engineering crew. */
export const INCIDENT_INJURY_HOOKS: NutrilliumHooks = Object.freeze({
  injured: (state: GalaxyState, commanderId: string, count: number, now: number) =>
    injure(
      state,
      commanderId,
      {
        count,
        severity: tuning.survival.injuries.value.incidentSeverity,
        cause: 'containment-incident',
        department: 'engineering',
      },
      now,
    ).state,
});

/** Refining accidents injure Mining and Refining crew. */
export const REFINING_INJURY_HOOKS: NutrilliumHooks = Object.freeze({
  injured: (state: GalaxyState, commanderId: string, count: number, now: number) =>
    injure(
      state,
      commanderId,
      {
        count,
        severity: tuning.survival.injuries.value.incidentSeverity,
        cause: 'refining-accident',
        department: 'mining-and-refining',
      },
      now,
    ).state,
});

/** How many harmful hazards a landing party meets on a body (heavy gravity counts as one). */
export function landingHazards(
  state: Parameters<SurveyHooks['landed']>[0],
  systemId: string,
  bodyId: string,
): number {
  const system = surveyedSystem(galaxyOf(state), systemId);
  if (system === undefined) return 0;
  const regions = system.bodyDetail(bodyId)?.regions.regions ?? [];
  const site = regions.find((r) => r.id === landingSites(regions)[0]);
  const hazards = (site?.hazards ?? []).filter((h) => HARMFUL.has(h)).length;
  const gravity = system.detail.physics.get(bodyId)?.gravity ?? 0;
  return hazards + (gravity > tuning.survival.injuries.value.landing.heavyGravity ? 1 : 0);
}

/** A ground survey's landing party can be hurt by a hazardous world (seeded per landing). */
export const landedInjuries: SurveyHooks['landed'] = (state, commanderId, landing) => {
  const hazards = landingHazards(state, landing.systemId, landing.bodyId);
  if (hazards === 0) return { state, events: [] };
  const rng = surveyRng(
    state,
    'landing-injury',
    `${commanderId}/${landing.systemId}/${landing.bodyId}/${String(landing.now)}`,
  );
  const chance = Math.min(0.9, hazards * tuning.survival.injuries.value.landing.perHazard);
  if (!rng.chance(chance)) return { state, events: [] };
  const hurt = injure(
    state,
    commanderId,
    {
      count: rng.nextInt(1, Math.min(3, hazards + 1)),
      severity: hazards >= 2 ? 'serious' : 'minor',
      cause: 'landing',
      department: 'tactical',
    },
    landing.now,
  );
  return { state: hurt.state, events: hurt.events };
};

/** Prey wounds Hunting crew; toxic meat poisons anyone. Disease exposure waits for AR-0168. */
export const HUNT_INJURY_HOOKS: Pick<HuntHooks, 'poisoned' | 'wounded'> = Object.freeze({
  poisoned: (state, commanderId, { count }, now) => {
    const hurt = injure(state, commanderId, { count, severity: 'minor', cause: 'poisoning' }, now);
    return { state: hurt.state, events: hurt.events };
  },
  wounded: (state, commanderId, { count }, now) => {
    const hurt = injure(
      state,
      commanderId,
      { count, severity: 'serious', cause: 'hunting', department: 'hunting' },
      now,
    );
    return { state: hurt.state, events: hurt.events };
  },
});
