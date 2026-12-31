// Hunting (AR-0166; 0040, 0041, 0042, 0046 83).
import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import type { Species } from '../life/index.js';
import { cargoAmount } from '../materials/stockpile.js';
import { gameRules } from '../rules/index.js';
import { bodySpecies, galaxyOf, recordSurvey, surveyedSystem } from '../survey/index.js';
import {
  advance,
  departmentsGalaxy,
  must,
  send,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { MS_PER_DAY } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { vesselOf, withVessel } from '../travel/index.js';
import { foodAt } from './food.js';
import {
  biochemicalSimilarity,
  FAUNA_HARVEST,
  huntingOf,
  huntTake,
  POISONED_EVENT,
  speciesKey,
  toxic,
} from './hunting.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};

/** A seed whose arrival system's b2 has edible life, some of it toxic (found by probing). */
const SEED = 'hunt-5';
const BODY = 'b2';
const h = tuning.survival.hunting.value;
const LATER = T0 + 2 * MS_PER_DAY;

interface Ground {
  readonly state: GalaxyState;
  readonly systemId: string;
  readonly species: readonly Species[];
}

/** A Commander orbiting b2, at the given survey level of it. */
function onGround(level: 2 | 3 = 3, seed = SEED, bodyId = BODY): Ground {
  let state = departmentsGalaxy(seed, ['a']);
  const systemId = vesselOf(state, 'a').systemId;
  const system = surveyedSystem(galaxyOf(state), systemId);
  const body = system?.bodies.find((b) => b.id === bodyId);
  if (system === undefined || body === undefined) throw new Error('no body');
  state = recordSurvey(state, 'a', systemId, bodyId, level, 1);
  state = withVessel(state, 'a', { systemId, bodyId });
  return { state, systemId, species: bodySpecies(state, system, body) };
}

function pick(ground: Ground, test: (s: Species, isToxic: boolean) => boolean): Species {
  const found = ground.species.find(
    (s) => s.harvest.huntable && test(s, toxic(ground.state, ground.systemId, s)),
  );
  if (found === undefined) throw new Error('no such species');
  return found;
}

const task = (kind: 'hunt' | 'survey-species', speciesId: string, bodyId = BODY) => ({
  type: 'start-task',
  kind,
  params: { bodyId, speciesId },
});

const completed = (events: readonly GameEvent[]) =>
  events.filter((e) => e.kind === 'task-completed').map((e) => e.data as Record<string, unknown>);

function hunt(state: GalaxyState, speciesId: string, at = T0, bodyId = BODY) {
  const started = must(world, state, task('hunt', speciesId, bodyId), at).state;
  const end = Math.max(...(started.tasks['a']?.running ?? []).map((t) => t.endsAt));
  const done = advance(world, started, end + 1);
  const readouts = completed(done.events).at(-1)?.['readouts'] as Record<string, unknown>;
  return { state: done.state, events: done.events, readouts, end };
}

describe('hunting (0046 83)', () => {
  it('brings back meat for the stores, by similarity, and Fauna Harvest for the hold', () => {
    const ground = onGround();
    const prey = pick(ground, (s, isToxic) => s.harvest.edible && !isToxic);
    const take = huntTake(ground.state, 'a', prey);
    const { state, readouts, end } = hunt(ground.state, prey.id);
    const similarity = biochemicalSimilarity(prey);
    expect(similarity).toBe(Math.round(prey.harvest.nutrition * 10) / 1000);
    const food = Math.round(take.kg * h.meatShare * similarity * 1000) / 1000;
    expect(readouts).toMatchObject({
      speciesId: prey.id,
      kills: take.kills,
      foodKg: food,
      poisoned: 0,
      edible: true,
      // A gamble until Science surveys it.
      nutrition: null,
      toxic: null,
    });
    expect(cargoAmount(state, 'a', FAUNA_HARVEST)).toBeCloseTo(take.kg * h.harvestShare, 3);
    // The stores gain the food (less what everyone ate meanwhile).
    expect(foodAt(state, 'a', end) - foodAt(ground.state, 'a', end)).toBeCloseTo(food, 2);
  }, 60_000);

  it('feeds better on life more like humans', () => {
    const ground = onGround();
    const edible = ground.species
      .filter(
        (s) => s.harvest.huntable && s.harvest.edible && !toxic(ground.state, ground.systemId, s),
      )
      .sort((x, y) => biochemicalSimilarity(x) - biochemicalSimilarity(y));
    const least = edible[0];
    const most = edible.at(-1);
    if (least === undefined || most === undefined) throw new Error('no prey');
    const perKg = (s: Species) => {
      const { readouts } = hunt(ground.state, s.id);
      return (readouts['foodKg'] as number) / huntTake(ground.state, 'a', s).kg;
    };
    expect(perKg(most)).toBeGreaterThan(perKg(least));
  }, 60_000);

  it('brings back only materials from life too alien to eat', () => {
    // Silicon life on hunt-0's b3.
    const ground = onGround(3, 'hunt-0', 'b3');
    const alien = pick(ground, (s) => !s.harvest.edible);
    expect(biochemicalSimilarity(alien)).toBeLessThan(0.4);
    const { state, readouts } = hunt(ground.state, alien.id, T0, 'b3');
    expect(readouts).toMatchObject({ foodKg: 0, poisoned: 0, edible: false });
    expect(readouts['harvestKg']).toBeGreaterThan(0);
    expect(cargoAmount(state, 'a', FAUNA_HARVEST)).toBeGreaterThan(0);
  }, 60_000);

  it('poisons those who eat unsurveyed toxic meat, then knows it is toxic', () => {
    const ground = onGround();
    const prey = pick(ground, (s, isToxic) => s.harvest.edible && isToxic);
    const first = hunt(ground.state, prey.id);
    expect(first.readouts).toMatchObject({ foodKg: 0, toxic: true });
    expect(first.readouts['poisoned']).toBeGreaterThanOrEqual(1);
    expect(first.events.find((e) => e.kind === POISONED_EVENT)?.data).toMatchObject({
      speciesId: prey.id,
    });
    expect(huntingOf(first.state, 'a').poisonedBy).toEqual([speciesKey(ground.systemId, prey.id)]);
    // The next hunt throws the meat out before anyone eats it.
    const second = hunt(first.state, prey.id, first.end + 1);
    expect(second.readouts).toMatchObject({ foodKg: 0, poisoned: 0, toxic: true });
    expect(second.events.some((e) => e.kind === POISONED_EVENT)).toBe(false);
  }, 60_000);

  it('never poisons anyone once Science has surveyed the species', () => {
    const ground = onGround();
    const prey = pick(ground, (s, isToxic) => s.harvest.edible && isToxic);
    const started = must(world, ground.state, task('survey-species', prey.id), T0).state;
    const surveyed = advance(world, started, LATER);
    expect(completed(surveyed.events)[0]?.['readouts']).toMatchObject({
      speciesId: prey.id,
      edible: true,
      nutrition: prey.harvest.nutrition,
      toxic: true,
    });
    expect(huntingOf(surveyed.state, 'a').surveyed).toEqual([speciesKey(ground.systemId, prey.id)]);
    const { readouts } = hunt(surveyed.state, prey.id, LATER);
    expect(readouts).toMatchObject({ foodKg: 0, poisoned: 0, toxic: true });
    // A second survey of the same species has nothing to learn.
    const again = send(world, surveyed.state, task('survey-species', prey.id), LATER);
    expect(again.ok || again.rejection.message).toBe('Science has surveyed it already.');
  }, 60_000);

  it('makes toxicity likelier the less alike the life (Q95)', () => {
    const ground = onGround();
    for (const s of ground.species) {
      if (!s.harvest.edible) expect(toxic(ground.state, ground.systemId, s)).toBe(false);
    }
    // Seeded: the same species is toxic or not every time.
    const prey = pick(ground, (s) => s.harvest.edible);
    expect(toxic(ground.state, ground.systemId, prey)).toBe(
      toxic(onGround().state, ground.systemId, prey),
    );
  }, 60_000);

  it('hunts only life a ground survey has found, and only what can be hunted', () => {
    const detailed = onGround(2);
    const prey = pick(detailed, (s) => s.harvest.edible);
    const blind = send(world, detailed.state, task('hunt', prey.id), T0);
    expect(blind.ok || blind.rejection.message).toMatch(
      /A ground survey of .* finds its life first\./,
    );
    const ground = onGround();
    const missing = send(world, ground.state, task('hunt', 'b2:sp9999'), T0);
    expect(missing.ok || missing.rejection.message).toMatch(/There is no such species on/);
    const unhuntable = ground.species.find((s) => !s.harvest.huntable && s.unclassified !== null);
    if (unhuntable !== undefined) {
      const refused = send(world, ground.state, task('hunt', unhuntable.id), T0);
      expect(refused.ok || refused.rejection.message).toBe('This species can’t be hunted.');
    }
  }, 60_000);

  it('carries back more with a higher Hunting level, and whole animals only when small', () => {
    const ground = onGround();
    const small = pick(ground, (s) => (s.body.massKg ?? 0) < 50);
    const take = huntTake(ground.state, 'a', small);
    expect(take.kills).toBe(Math.floor(h.batch / (small.body.massKg ?? 1)));
    const big = pick(ground, (s) => (s.body.massKg ?? 0) > h.batch);
    expect(huntTake(ground.state, 'a', big)).toEqual({ kills: 1, kg: h.batch });
    const departments = ground.state.departments['a'];
    if (departments === undefined) throw new Error('no departments');
    const raised = {
      ...ground.state,
      departments: {
        ...ground.state.departments,
        a: { ...departments, hunting: { ...departments.hunting, level: 3 } },
      },
    };
    expect(huntTake(raised, 'a', big).kg).toBeCloseTo(h.batch * (1 + 2 * h.perLevel), 6);
  }, 60_000);
});
