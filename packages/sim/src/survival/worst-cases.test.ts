// Survival worst cases (AR-0172; 0048, 0049, 0061, 0062 92e–92f): the survival clocks stacked
// against each other, the Commander away, and still a way forward (CLAUDE.md shared-galaxy rule 11).
import { describe, expect, it } from 'vitest';
import { collapseOf } from '../favor/collapse.js';
import { peopleFavor } from '../favor/change.js';
import { OFFLINE_FLOORS } from '../favor/offline.js';
import type { GalaxyState } from '../galaxy/index.js';
import { cargoOf, takeCargo } from '../materials/stockpile.js';
import { nutrilliumOf, withNutrillium } from '../nutrillium/index.js';
import { gameRules } from '../rules/index.js';
import {
  advance,
  departmentsGalaxy,
  must,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { gameYears, MS_PER_DAY, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { PASSENGERS_WOKEN_EVENT } from './cryo.js';
import {
  awakeHeadcount,
  FOOD_RAN_OUT_EVENT,
  foodAt,
  rescheduleFood,
  STARVATION_EVENT,
} from './food.js';
import { crewFoodPerYear, cryoNt7PerYear, storesOf, withStores } from './manifest.js';
import {
  OFFLINE_CAP_STEP,
  OUTBREAK_TREATED_EVENT,
  OUTBREAK_WORSENED_EVENT,
  outbreaksOf,
  startOutbreak,
} from './outbreaks.js';
import { passengersOf } from './passengers.js';
import { galaxyPathogens, type Pathogen } from './pathogens.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};
const PER_PERSON = tuning.survival.foodPerPerson.value;
const YEAR = toRealMs(gameYears(1));

/** A galaxy with every survival clock running: `food` kg in the stores, `nt7` kg of NT-7. */
function survival(text: string, food: number, nt7: number): GalaxyState {
  let state = departmentsGalaxy(text, ['a'], { foodClock: true });
  const n = nutrilliumOf(state, 'a');
  state = withNutrillium(state, 'a', { ...n, stock: { ...n.stock, 'nt-7': nt7 } });
  const stores = storesOf(state, 'a');
  return rescheduleFood(withStores(state, 'a', { ...stores, food, asOf: T0 }), 'a', T0);
}

/** Nothing to treat with: no Medpacs in the stores and nothing in the hold to make them. */
function bare(state: GalaxyState): GalaxyState {
  let next = withStores(state, 'a', { ...storesOf(state, 'a'), medpacs: 0 });
  for (const [id, kg] of Object.entries(cargoOf(next, 'a'))) next = takeCargo(next, 'a', id, kg);
  return next;
}

/** The deadliest pathogen, at its worst start. */
function deadliest(state: GalaxyState): Pathogen {
  const worst = [...galaxyPathogens(state)].sort((a, b) => b.lethality - a.lethality)[0];
  if (worst === undefined) throw new Error('no pathogens');
  return { ...worst, virulence: 3, clearChance: 0 };
}

describe('the food guarantee, run through (0048)', () => {
  it('the lowest food and NT-7 rolls finish the opening arc with no hunting', () => {
    const { foodYears, nt7Years } = tuning.survival.manifest.value;
    const { years } = tuning.survival.openingArc.value;
    const state = survival(
      'worst-food',
      foodYears[0] * crewFoodPerYear(),
      nt7Years[0] * cryoNt7PerYear(),
    );
    const asleep = passengersOf(state, 'a').cryo;
    const end = T0 + years * YEAR;
    const done = advance(world, state, end);
    expect(done.events.filter((e) => e.kind === STARVATION_EVENT)).toEqual([]);
    expect(done.events.filter((e) => e.kind === FOOD_RAN_OUT_EVENT)).toEqual([]);
    expect(done.events.filter((e) => e.kind === PASSENGERS_WOKEN_EVENT)).toEqual([]);
    expect(awakeHeadcount(done.state, 'a')).toBe(awakeHeadcount(state, 'a'));
    expect(passengersOf(done.state, 'a').cryo).toBe(asleep);
    expect(foodAt(done.state, 'a', end)).toBeGreaterThan(0);
  }, 120_000);
});

describe('a week offline, short of food, with an outbreak (0049, 0062 92e–92f)', () => {
  it('never collapses: favor holds at the floor, the outbreak at Serious, and people live', () => {
    // A game month of food, nothing to treat with, the deadliest pathogen.
    const base = bare(
      survival(
        'worst-week',
        (awakeHeadcount(departmentsGalaxy('worst-week'), 'a') * PER_PERSON) / 12,
        1e6,
      ),
    );
    const state = startOutbreak(base, 'a', deadliest(base), 'eating', T0).state;
    const end = T0 + 7 * MS_PER_DAY;
    const done = advance(world, state, end);
    expect(done.events.some((e) => e.kind === STARVATION_EVENT)).toBe(true);
    // Never above Serious while away.
    for (const e of done.events.filter((x) => x.kind === OUTBREAK_WORSENED_EVENT)) {
      expect((e.data as { step: number }).step).toBeLessThanOrEqual(OFFLINE_CAP_STEP);
    }
    for (const o of outbreaksOf(done.state, 'a').list) {
      expect(o.step).toBeLessThanOrEqual(OFFLINE_CAP_STEP);
    }
    expect(done.events.some((e) => e.kind === OUTBREAK_TREATED_EVENT)).toBe(false);
    // Absence can bring Unrest, never Rebellion or a Collapse Crisis (0099 F5).
    expect([undefined, 'unrest']).toContain(collapseOf(done.state, 'a')?.stage);
    expect(peopleFavor(done.state, 'a', end)).toBeGreaterThanOrEqual(
      OFFLINE_FLOORS.combined - 1e-6,
    );
    // People are left, awake or asleep. Canon floors favor here, not lives: a week of this can
    // starve the whole awake crew, leaving only those in cryo (a found issue for the epic report).
    expect(awakeHeadcount(done.state, 'a') + passengersOf(done.state, 'a').cryo).toBeGreaterThan(0);
  }, 120_000);
});

describe('waking by standing order (0062 92e)', () => {
  it('never wakes a wave into starvation: each is fed for the cover time, outbreak and all', () => {
    // Food for the crew for about three game years, NT-7 for decades: the order runs a while.
    const crew = awakeHeadcount(departmentsGalaxy('worst-order'), 'a');
    const base = bare(survival('worst-order', crew * PER_PERSON * 3, 1e6));
    const sick = startOutbreak(base, 'a', deadliest(base), 'hunting', T0).state;
    const ordered = must(world, sick, { type: 'set-wake-order', perMonth: 50 }, T0).state;
    const end = T0 + 28 * MS_PER_DAY;
    const done = advance(world, ordered, end);
    const waves = done.events.filter(
      (e) =>
        e.kind === PASSENGERS_WOKEN_EVENT && (e.data as { reason?: string }).reason === 'order',
    );
    expect(waves.length).toBeGreaterThan(0);
    const ranOut = done.events.find((e) => e.kind === FOOD_RAN_OUT_EVENT);
    const cover = toRealMs(gameYears(tuning.survival.cryo.value.coverYears));
    const last = Math.max(...waves.map((w) => w.at));
    // The last wave was fed for the cover time: food lasted at least that long after it.
    expect((ranOut?.at ?? end) - last).toBeGreaterThanOrEqual(cover - 1000);
    // And no wave came once food was gone.
    if (ranOut !== undefined) expect(waves.every((w) => w.at < ranOut.at)).toBe(true);
  }, 120_000);
});
