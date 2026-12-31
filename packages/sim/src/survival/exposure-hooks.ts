// Where outbreaks come from (AR-0168; 0041 79b, 0042 80a): the hooks other systems call, wired to
// `expose`. Enclave contact and trade call `expose` and `carryToEnclave` when those systems land.
//
// | Exposure                         | Base | Similarity                         |
// |----------------------------------|------|------------------------------------|
// | a landing party on a world with life | 5%   | the most human-like species there |
// | hunting                          | 10%  | the prey's                         |
// | eating hunted meat (proposed)    | 4%   | the prey's                         |

import { galaxyOf, surveyedSystem, bodySpecies, type SurveyHooks } from '../survey/index.js';
import { biochemicalSimilarity, type HuntHooks } from './hunting.js';
import { landedInjuries } from './injury-hooks.js';
import { expose } from './outbreaks.js';

/** The Biochemical Similarity of a body's most human-like life, or 0 if it has none. */
export function bodySimilarity(
  state: Parameters<SurveyHooks['landed']>[0],
  systemId: string,
  bodyId: string,
): number {
  const system = surveyedSystem(galaxyOf(state), systemId);
  const body = system?.bodies.find((b) => b.id === bodyId);
  if (system === undefined || body === undefined) return 0;
  return bodySpecies(state, system, body).reduce(
    (best, s) => Math.max(best, biochemicalSimilarity(s)),
    0,
  );
}

/** A landing party on a world with life is exposed to its diseases. */
export const landedExposure: SurveyHooks['landed'] = (state, commanderId, landing) =>
  expose(
    state,
    commanderId,
    {
      source: 'landing',
      similarity: bodySimilarity(state, landing.systemId, landing.bodyId),
      key: `${landing.systemId}/${landing.bodyId}`,
    },
    landing.now,
  );

/** A landing: hazards may hurt the party (AR-0167), and life may make them sick. */
export const landedSurvival: SurveyHooks['landed'] = (state, commanderId, landing) => {
  const hurt = landedInjuries(state, commanderId, landing);
  const sick = landedExposure(hurt.state, commanderId, landing);
  return { state: sick.state, events: [...hurt.events, ...sick.events] };
};

/** Hunting exposes the party, and eating the meat exposes everyone again. */
export const HUNT_EXPOSURE_HOOKS: Pick<HuntHooks, 'exposed'> = Object.freeze({
  exposed: (state, commanderId, { speciesId, similarity, eaten }, now) => {
    const hunted = expose(
      state,
      commanderId,
      { source: 'hunting', similarity, key: speciesId },
      now,
    );
    if (!eaten) return hunted;
    const ate = expose(
      hunted.state,
      commanderId,
      { source: 'eating', similarity, key: speciesId },
      now,
    );
    return { state: ate.state, events: [...hunted.events, ...ate.events] };
  },
});
