// Treatments, supplies, resistance and standing medical orders (AR-0169; 0041 79f–79i, 0042 80e–80f,
// 0062 92f).
import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { cargoAmount, loadCargo } from '../materials/stockpile.js';
import { gameRules } from '../rules/index.js';
import {
  advance,
  departmentsGalaxy,
  must,
  send,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { MS_PER_DAY, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { storesOf, withStores } from './manifest.js';
import { medicineOf, noteSeen, resistanceReduction, TREATMENT_FOR } from './medicine.js';
import {
  exposureChance,
  OUTBREAK_TREATED_EVENT,
  OUTBREAK_WORSENED_EVENT,
  outbreakDoses,
  outbreaksOf,
  startOutbreak,
} from './outbreaks.js';
import { galaxyPathogens, type InfectionType, type Pathogen } from './pathogens.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};
const m = tuning.survival.medicine.value;
const HALF = toRealMs(tuning.survival.outbreaks.value.halfStep);

const task = (kind: string, params: Record<string, unknown>) => ({
  type: 'start-task',
  kind,
  params,
});

/** Advances past the Commander's last running task. */
function finish(state: GalaxyState) {
  const end = Math.max(...(state.tasks['a']?.running ?? []).map((t) => t.endsAt));
  return { ...advance(world, state, end + 1), end: end + 1 };
}

/** A Commander at milestone 1 (Expedition), here and present for a while. */
function atMilestone(seed: string, until = T0 + 30 * MS_PER_DAY): GalaxyState {
  const state = departmentsGalaxy(seed, ['a']);
  const a = state.commanders['a'];
  if (a === undefined) throw new Error('no commander');
  return {
    ...state,
    milestones: { ...state.milestones, a: { awarded: [{ number: 1, at: T0 }], closed: 1 } },
    commanders: {
      ...state.commanders,
      a: { ...a, lastVisitAt: until, returnedAt: T0 - MS_PER_DAY },
    },
  };
}

function load(state: GalaxyState, kg: Record<string, number>): GalaxyState {
  let next = state;
  for (const [id, amount] of Object.entries(kg)) next = loadCargo(next, 'a', id, amount).state;
  return next;
}

const pathogenOfType = (state: GalaxyState, type: InfectionType): Pathogen => {
  const p = galaxyPathogens(state).find((x) => x.type === type && x.clearChance < 0.2);
  const any = p ?? galaxyPathogens(state).find((x) => x.type === type);
  if (any === undefined) throw new Error('no pathogen');
  return any;
};

describe('treatment research (0041 79f)', () => {
  it('opens at milestone 1 and needs samples from an outbreak of that type', () => {
    const early = { ...departmentsGalaxy('res-early', ['a']), milestones: {} };
    const closed = send(world, early, task('research-treatment', { type: 'viral' }), T0);
    expect(closed.ok || closed.rejection.message).toBe(
      'Research into Antivirals opens at milestone 1.',
    );
    const state = atMilestone('res-samples');
    const blind = send(world, state, task('research-treatment', { type: 'viral' }), T0);
    expect(blind.ok || blind.rejection.message).toBe(
      'Research needs samples: no viral infection has struck the crew yet.',
    );
    // An outbreak gives Medical samples of its type.
    const sick = startOutbreak(state, 'a', pathogenOfType(state, 'viral'), 'hunting', T0).state;
    expect(medicineOf(sick, 'a').seen).toEqual(['viral']);
    const done = finish(must(world, sick, task('research-treatment', { type: 'viral' }), T0).state);
    expect(medicineOf(done.state, 'a').researched).toEqual(['viral']);
    const again = send(world, done.state, task('research-treatment', { type: 'viral' }), done.end);
    expect(again.ok || again.rejection.message).toBe('Antivirals are researched already.');
  }, 60_000);
});

describe('medical supplies (0041 79h, 0074)', () => {
  it('makes Medpacs from common materials into the stores', () => {
    const state = load(atMilestone('sup-medpac'), { water: 20, polymers: 8, carbon: 2 });
    const before = storesOf(state, 'a').medpacs;
    const done = finish(
      must(world, state, task('make-medical-supplies', { supply: 'medpac', batches: 2 }), T0).state,
    );
    expect(storesOf(done.state, 'a').medpacs).toBe(before + 2 * m.recipes.medpac.output);
    expect(cargoAmount(done.state, 'a', 'water')).toBeCloseTo(0, 6);
  }, 60_000);

  it('makes treatments only once researched, more doses a batch from Solace Lichen', () => {
    let state = load(atMilestone('sup-treat'), {
      water: 20,
      polymers: 8,
      'medical-extracts': 4,
      'solace-lichen': 1,
    });
    const early = send(world, state, task('make-medical-supplies', { supply: 'antiviral' }), T0);
    expect(early.ok || early.rejection.message).toBe("Antivirals aren't researched yet.");
    state = { ...state, medicine: { a: { ...medicineOf(state, 'a'), researched: ['viral'] } } };
    const standard = finish(
      must(world, state, task('make-medical-supplies', { supply: 'antiviral' }), T0).state,
    );
    expect(medicineOf(standard.state, 'a').supplies.antiviral).toBe(m.recipes.treatment.output);
    const better = finish(
      must(
        world,
        standard.state,
        task('make-medical-supplies', { supply: 'antiviral', lichen: true }),
        standard.end,
      ).state,
    );
    expect(medicineOf(better.state, 'a').supplies.antiviral).toBe(
      m.recipes.treatment.output + m.recipes.lichen.output,
    );
    expect(m.recipes.lichen.output).toBeGreaterThan(m.recipes.treatment.output);
  }, 60_000);

  it('renders Medical Extracts from Fauna Harvest in Mining and Refining', () => {
    const state = load(atMilestone('sup-extracts'), { 'fauna-harvest': 10 });
    const done = finish(
      must(world, state, task('refine-material', { recipe: 'medical-extracts-from-fauna' }), T0)
        .state,
    );
    expect(cargoAmount(done.state, 'a', 'medical-extracts')).toBe(1);
  }, 60_000);
});

describe('the matching treatment (0042 80e)', () => {
  it('cures at any level; the wrong one does nothing; unresearched ones are refused', () => {
    const base = atMilestone('match');
    const pathogen = { ...pathogenOfType(base, 'bacterial'), virulence: 3 };
    let state = startOutbreak(base, 'a', pathogen, 'hunting', T0).state;
    const id = outbreaksOf(state, 'a').list[0]?.id ?? '';
    const refused = send(
      world,
      state,
      task('treat-outbreak', { outbreakId: id, treatment: 'antibacterial' }),
      T0,
    );
    expect(refused.ok || refused.rejection.message).toBe("Antibacterials aren't researched yet.");
    state = {
      ...state,
      medicine: {
        a: {
          ...medicineOf(state, 'a'),
          researched: ['viral', 'bacterial'],
          supplies: { antiviral: 50, antibacterial: 50, antifungal: 0 },
        },
      },
    };
    const wrong = finish(
      must(world, state, task('treat-outbreak', { outbreakId: id, treatment: 'antiviral' }), T0)
        .state,
    );
    expect(outbreaksOf(wrong.state, 'a').list).toHaveLength(1);
    const right = finish(
      must(
        world,
        wrong.state,
        task('treat-outbreak', { outbreakId: id, treatment: TREATMENT_FOR.bacterial }),
        wrong.end,
      ).state,
    );
    expect(outbreaksOf(right.state, 'a').list).toEqual([]);
    expect(medicineOf(right.state, 'a').supplies.antibacterial).toBe(
      50 - outbreakDoses(state, 'a'),
    );
  }, 60_000);
});

describe('resistance (0041 79g, 0042 80f)', () => {
  it('rises a level at a time to five, costing Medical Extracts, and lowers exposure', () => {
    let state = load(atMilestone('resist'), { 'medical-extracts': 40 });
    const before = exposureChance(
      state,
      'a',
      { source: 'hunting', similarity: 1 },
      'fungal',
      resistanceReduction,
    );
    let now = T0;
    for (let level = 1; level <= 5; level++) {
      const done = finish(
        must(world, state, task('build-resistance', { type: 'fungal' }), now).state,
      );
      state = done.state;
      now = done.end;
      expect(medicineOf(state, 'a').resistance.fungal).toBe(level);
    }
    expect(cargoAmount(state, 'a', 'medical-extracts')).toBeCloseTo(
      40 - m.resistanceExtracts * (1 + 2 + 3 + 4 + 5),
      6,
    );
    const after = exposureChance(
      state,
      'a',
      { source: 'hunting', similarity: 1 },
      'fungal',
      resistanceReduction,
    );
    expect(after).toBeCloseTo(before * (1 - 0.75), 9);
    const capped = send(world, state, task('build-resistance', { type: 'fungal' }), now);
    expect(capped.ok || capped.rejection.message).toBe(
      'Resistance to fungal infection is as high as it goes.',
    );
    // Civilization-wide, by type: viral resistance is untouched.
    expect(resistanceReduction(state, 'a', 'viral')).toBe(0);
    // And outbreaks start milder: two half-steps lower at level 5.
    const sick = startOutbreak(
      state,
      'a',
      { ...pathogenOfType(state, 'fungal'), virulence: 3 },
      'hunting',
      now,
    );
    expect(outbreaksOf(sick.state, 'a').list[0]?.step).toBe(1);
  }, 120_000);
});

describe('standing medical orders (0041 79i, 0062 92f)', () => {
  /** An away Commander with an outbreak at Serious. */
  function awaySick(seed: string) {
    const base = departmentsGalaxy(seed, ['a']);
    const pathogen = { ...pathogenOfType(base, 'viral'), virulence: 3 };
    return startOutbreak(base, 'a', pathogen, 'eating', T0).state;
  }

  it('treat with Medpacs from stock while the Commander is away', () => {
    const state = awaySick('orders-medpacs');
    const medpacs = storesOf(state, 'a').medpacs;
    const later = advance(world, state, T0 + HALF + 1);
    const treated = later.events.find((e) => e.kind === OUTBREAK_TREATED_EVENT)?.data;
    expect(treated).toMatchObject({ orders: true, step: 2 });
    expect(later.events.some((e) => e.kind === OUTBREAK_WORSENED_EVENT)).toBe(false);
    expect(storesOf(later.state, 'a').medpacs).toBe(medpacs - outbreakDoses(state, 'a'));
  }, 60_000);

  it('craft Medpacs from the hold when the stores run out, and hold otherwise', () => {
    const empty = withStores(awaySick('orders-craft'), 'a', {
      ...storesOf(awaySick('orders-craft'), 'a'),
      medpacs: 0,
    });
    const stocked = load(empty, { water: 10, polymers: 4, carbon: 1 });
    const crafted = advance(world, stocked, T0 + HALF + 1);
    const data = crafted.events.find((e) => e.kind === OUTBREAK_TREATED_EVENT)?.data as {
      crafted: number;
    };
    expect(data.crafted).toBe(m.recipes.medpac.output);
    // With nothing to treat or craft from, it holds at Serious as before (AR-0168).
    const bare = advance(world, empty, T0 + HALF + 1);
    expect(bare.events.some((e) => e.kind === OUTBREAK_TREATED_EVENT)).toBe(false);
    expect(outbreaksOf(bare.state, 'a').list[0]?.step).toBe(3 + 1);
  }, 60_000);

  it('cure with the matching treatment when it is researched and in stock', () => {
    const state = awaySick('orders-cure');
    const ready = {
      ...state,
      medicine: {
        a: {
          ...medicineOf(noteSeen(state, 'a', 'viral'), 'a'),
          researched: ['viral' as const],
          supplies: { antiviral: 30, antibacterial: 0, antifungal: 0 },
        },
      },
    };
    const later = advance(world, ready, T0 + HALF + 1);
    expect(later.events.find((e) => e.kind === OUTBREAK_TREATED_EVENT)?.data).toMatchObject({
      cured: true,
      orders: true,
      treatment: 'antiviral',
    });
    expect(outbreaksOf(later.state, 'a').list).toEqual([]);
  }, 60_000);
});
