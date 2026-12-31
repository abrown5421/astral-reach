// Hunting (AR-0166; 0040, 0041, 0042, 0046): the Hunting department hunts Unclassified Life on bodies
// the Commander has ground-surveyed, for food and materials.
//
// - **Biochemical similarity** sets how nourishing the meat is (0046 83). Carbon-and-water life is
//   the only life people can eat; its seeded nutrition is its similarity to humans (0.4 to 0.9).
//   Other chemistries are too alien to eat: hunting them brings back materials only, and their
//   similarity is a fixed low value by chemistry (down to 0.05 for silicon life, 0042 80a).
// - **Toxicity** is seeded per species: the less alike, the likelier (Q95). Eating toxic meat
//   poisons some of those awake (a hook: poisoning is treated as an injury, AR-0167) and the meat is
//   thrown out; the Commander then knows the species is toxic.
// - **Species surveys:** Science can survey a species first to learn its nutrition and toxicity, so
//   toxic meat is thrown out before anyone eats it. Unsurveyed meat is a gamble.
// - **Disease exposure:** each hunt exposes the crew to the species (a hook: outbreaks, AR-0168),
//   with the species' similarity, and says whether its meat was eaten.
//
// A hunt carries back up to its batch (more with the department's level): whole animals for small
// species, what can be butchered and carried for big ones. Part of it is meat; part is Fauna
// Harvest for the cargo hold (hides, bone, medical extracts). What doesn't fit in the hold is left.

import { z } from 'zod';
import type { EventInput } from '../commands/index.js';
import { departmentsOf, taskKind, type TaskKind } from '../departments/index.js';
import type { CommanderId, GalaxyState } from '../galaxy/index.js';
import type { Species } from '../life/index.js';
import { cargoFree, loadCargo } from '../materials/stockpile.js';
import {
  bodySpecies,
  galaxyOf,
  surveyRng,
  surveyedSystem,
  systemView,
  type LocationProvider,
} from '../survey/index.js';
import { tuning } from '../tuning/index.js';
import { addFood, awakeHeadcount } from './food.js';
import type { CommanderHunting } from './hunting-schema.js';

export const HUNT = 'hunt';
export const SURVEY_SPECIES = 'survey-species';
/** The material a hunt loads into the cargo hold. */
export const FAUNA_HARVEST = 'fauna-harvest';

/** Events: meat from a toxic species poisoned those who ate it. */
export const POISONED_EVENT = 'poisoned';

export const HuntParamsSchema = z.strictObject({
  bodyId: z.string().min(1),
  speciesId: z.string().min(1),
});
export type HuntParams = z.output<typeof HuntParamsSchema>;

/** What a hunt calls out to: injuries (AR-0167) and disease (AR-0168). */
export interface HuntHooks {
  /** Toxic meat poisoned `count` of those awake: treated as injuries. */
  readonly poisoned: (
    state: GalaxyState,
    commanderId: CommanderId,
    poisoning: { readonly speciesId: string; readonly count: number },
    now: number,
  ) => { readonly state: GalaxyState; readonly events: readonly EventInput[] };
  /** The prey hurt `count` of the hunting party. */
  readonly wounded: (
    state: GalaxyState,
    commanderId: CommanderId,
    wounding: { readonly speciesId: string; readonly count: number },
    now: number,
  ) => { readonly state: GalaxyState; readonly events: readonly EventInput[] };
  /** The hunt exposed the crew to the species' diseases. */
  readonly exposed: (
    state: GalaxyState,
    commanderId: CommanderId,
    exposure: {
      readonly speciesId: string;
      readonly similarity: number;
      /** Whether its meat was eaten (a further exposure). */
      readonly eaten: boolean;
    },
    now: number,
  ) => { readonly state: GalaxyState; readonly events: readonly EventInput[] };
}

const unchanged = (state: GalaxyState) => ({ state, events: [] });

/** No injuries or disease yet: poisonings are reported, exposures pass. */
export const NO_HUNT_HOOKS: HuntHooks = Object.freeze({
  poisoned: unchanged,
  wounded: unchanged,
  exposed: unchanged,
});

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** What a Commander knows of the species they've met (nothing known if nothing is stored). */
export function huntingOf(state: GalaxyState, commanderId: CommanderId): CommanderHunting {
  return state.hunting[commanderId] ?? { surveyed: [], poisonedBy: [] };
}

function withHunting(
  state: GalaxyState,
  commanderId: CommanderId,
  hunting: CommanderHunting,
): GalaxyState {
  return { ...state, hunting: { ...state.hunting, [commanderId]: hunting } };
}

const adding = (list: readonly string[], id: string) =>
  list.includes(id) ? [...list] : [...list, id].sort();

/** Whether people can eat it at all: only carbon-and-water life (0046 83). */
export function edible(species: Species): boolean {
  return species.harvest.edible;
}

/**
 * How alike the species is to humans, from ~0.05 (very alien) to 1 (0042 80a). For edible life it
 * is its nutrition; other chemistries take a fixed value.
 */
export function biochemicalSimilarity(species: Species): number {
  const table = tuning.survival.hunting.value.similarity;
  if (species.biochemistry === 'carbon-water') {
    return species.harvest.edible ? round3(species.harvest.nutrition / 100) : table['carbon-water'];
  }
  return table[species.biochemistry];
}

/** A species' galaxy-wide key: species IDs are only unique within their system. */
export function speciesKey(systemId: string, speciesId: string): string {
  return `${systemId}/${speciesId}`;
}

/** Whether eating the species poisons people: seeded, likelier the less alike it is (Q95). */
export function toxic(state: GalaxyState, systemId: string, species: Species): boolean {
  if (!edible(species)) return false;
  const chance = tuning.survival.hunting.value.toxicity * (1 - biochemicalSimilarity(species));
  return surveyRng(state, 'toxicity', speciesKey(systemId, species.id)).nextFloat() < chance;
}

/** Whether the Commander knows the species' nutrition and toxicity (a species survey). */
export function speciesKnown(
  state: GalaxyState,
  commanderId: CommanderId,
  systemId: string,
  speciesId: string,
): boolean {
  return huntingOf(state, commanderId).surveyed.includes(speciesKey(systemId, speciesId));
}

/** Whether the Commander knows the species is toxic, by a species survey or by being poisoned. */
export function knownToxic(
  state: GalaxyState,
  commanderId: CommanderId,
  systemId: string,
  species: Species,
): boolean {
  const key = speciesKey(systemId, species.id);
  const known = huntingOf(state, commanderId);
  if (known.poisonedBy.includes(key)) return true;
  return known.surveyed.includes(key) && toxic(state, systemId, species);
}

interface Quarry {
  readonly systemId: string;
  readonly species: Species;
}

/** The species a task is aimed at on a ground-surveyed body in the vessel's system, or why not. */
function quarry(
  state: GalaxyState,
  commanderId: CommanderId,
  params: HuntParams,
  location: LocationProvider,
): Quarry | string {
  const systemId = location.locate(state, commanderId).systemId;
  const system = surveyedSystem(galaxyOf(state), systemId);
  const body = system?.bodies.find((b) => b.id === params.bodyId);
  if (system === undefined || body === undefined) return 'There is no such body here.';
  const designation = system.designations.bodies.get(body.id) ?? body.id;
  const known = systemView(state, commanderId, system, location).bodies.get(body.id);
  if (known === undefined || known.level < 3) {
    return `A ground survey of ${designation} finds its life first.`;
  }
  const species = bodySpecies(state, system, body).find((s) => s.id === params.speciesId);
  if (species === undefined) return `There is no such species on ${designation}.`;
  const reach = location.reachProblem(state, commanderId, systemId, body.id);
  if (reach !== undefined) return reach;
  return { systemId, species };
}

/** What one hunt carries back before the hold limits it (kg), and how many animals that is. */
export function huntTake(
  state: GalaxyState,
  commanderId: CommanderId,
  species: Species,
): { readonly kills: number; readonly kg: number } {
  const h = tuning.survival.hunting.value;
  const level = departmentsOf(state, commanderId)?.hunting.level ?? 1;
  const batch = h.batch * (1 + h.perLevel * Math.max(0, level - 1));
  const mass = species.body.massKg ?? 0;
  if (mass <= 0) return { kills: 0, kg: 0 };
  // Small animals come back whole; a big one is butchered down to what the party can carry.
  const kills = Math.max(1, Math.floor(batch / mass));
  return { kills, kg: round3(Math.min(batch, kills * mass)) };
}

/** Why a hunt can't start now, or undefined if it can. */
export function huntProblem(
  state: GalaxyState,
  commanderId: CommanderId,
  params: HuntParams,
  location: LocationProvider,
): string | undefined {
  const found = quarry(state, commanderId, params, location);
  if (typeof found === 'string') return found;
  if (found.species.unclassified === null) return 'An Enclave’s people are not prey.';
  if (!found.species.harvest.huntable) return 'This species can’t be hunted.';
  return undefined;
}

/** The `hunt` task kind: Hunting brings back meat for the stores and Fauna Harvest for the hold. */
export function huntKind(location: LocationProvider, hooks: HuntHooks): TaskKind {
  return taskKind({
    id: HUNT,
    name: 'Hunting',
    lead: 'hunting',
    params: HuntParamsSchema,
    baseDuration: () => tuning.survival.hunting.value.time,
    check: (state, commanderId, params) => huntProblem(state, commanderId, params, location),
    complete: (state, commanderId, task, { now, rng }) => {
      const found = quarry(state, commanderId, task.params, location);
      if (typeof found === 'string') {
        return { state, readouts: { foodKg: 0, harvestKg: 0, reason: found } };
      }
      const { species, systemId } = found;
      const key = speciesKey(systemId, species.id);
      const h = tuning.survival.hunting.value;
      const take = huntTake(state, commanderId, species);
      const similarity = biochemicalSimilarity(species);
      const meat = round3(take.kg * h.meatShare);
      // Fauna Harvest goes into the hold; what doesn't fit is left behind.
      const loaded = loadCargo(
        state,
        commanderId,
        FAUNA_HARVEST,
        round3(Math.min(take.kg * h.harvestShare, cargoFree(state, commanderId))),
      );
      let next = loaded.state;
      const events: EventInput[] = [];
      // Dangerous prey fights back (AR-0167): the odds scale with its threat.
      const threat = (species.unclassified?.threat ?? 0) / 100;
      const wounded = rng.chance(Math.min(1, threat * tuning.survival.injuries.value.hunting))
        ? rng.nextInt(1, 2)
        : 0;
      if (wounded > 0) {
        const outcome = hooks.wounded(
          next,
          commanderId,
          { speciesId: species.id, count: wounded },
          now,
        );
        next = outcome.state;
        events.push(...outcome.events);
      }
      const isToxic = toxic(next, systemId, species);
      const forewarned = knownToxic(next, commanderId, systemId, species);
      // Meat is eaten only if it's edible and not known to be toxic.
      const eaten = edible(species) && !forewarned;
      let foodKg = 0;
      let poisoned = 0;
      if (eaten && isToxic) {
        // Those who ate it fell sick; the rest of the meat is thrown out.
        poisoned = Math.max(1, Math.round(awakeHeadcount(next, commanderId) * h.poisonShare));
        const known = huntingOf(next, commanderId);
        next = withHunting(next, commanderId, {
          ...known,
          poisonedBy: adding(known.poisonedBy, key),
        });
        events.push({ kind: POISONED_EVENT, data: { speciesId: species.id, count: poisoned } });
        const outcome = hooks.poisoned(
          next,
          commanderId,
          { speciesId: species.id, count: poisoned },
          now,
        );
        next = outcome.state;
        events.push(...outcome.events);
      } else if (eaten) {
        foodKg = round3(meat * similarity);
        next = addFood(next, commanderId, foodKg, now);
      }
      const exposure = hooks.exposed(
        next,
        commanderId,
        { speciesId: species.id, similarity, eaten },
        now,
      );
      next = exposure.state;
      events.push(...exposure.events);
      const surveyed = speciesKnown(next, commanderId, systemId, species.id);
      return {
        state: next,
        readouts: {
          speciesId: species.id,
          kills: take.kills,
          foodKg,
          harvestKg: loaded.added,
          poisoned,
          wounded,
          /** Known once Science surveyed the species; null if it's still a gamble. */
          nutrition: surveyed ? species.harvest.nutrition : null,
          toxic: surveyed || forewarned || poisoned > 0 ? isToxic : null,
          edible: edible(species),
        },
        events,
      };
    },
  });
}

/** Why a species survey can't start now, or undefined if it can. */
export function speciesSurveyProblem(
  state: GalaxyState,
  commanderId: CommanderId,
  params: HuntParams,
  location: LocationProvider,
): string | undefined {
  const found = quarry(state, commanderId, params, location);
  if (typeof found === 'string') return found;
  if (speciesKnown(state, commanderId, found.systemId, found.species.id))
    return 'Science has surveyed it already.';
  return undefined;
}

/** The `survey-species` task kind: Science learns a species' nutrition and toxicity (0046 83). */
export function surveySpeciesKind(location: LocationProvider): TaskKind {
  return taskKind({
    id: SURVEY_SPECIES,
    name: 'Species Survey',
    lead: 'science',
    params: HuntParamsSchema,
    baseDuration: () => tuning.survival.hunting.value.surveyTime,
    check: (state, commanderId, params) =>
      speciesSurveyProblem(state, commanderId, params, location),
    complete: (state, commanderId, task) => {
      const found = quarry(state, commanderId, task.params, location);
      if (typeof found === 'string') return { state, readouts: { reason: found } };
      const { species, systemId } = found;
      const known = huntingOf(state, commanderId);
      const next = withHunting(state, commanderId, {
        ...known,
        surveyed: adding(known.surveyed, speciesKey(systemId, species.id)),
      });
      return {
        state: next,
        readouts: {
          speciesId: species.id,
          edible: edible(species),
          nutrition: species.harvest.nutrition,
          similarity: biochemicalSimilarity(species),
          toxic: toxic(next, systemId, species),
          huntable: species.harvest.huntable,
        },
      };
    },
  });
}
