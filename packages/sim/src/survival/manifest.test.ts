// The starting manifest (AR-0163; 0047, 0048, 0049): equal value, ranges, the food guarantee, and
// what the starting part puts aboard.
import { describe, expect, it } from 'vitest';
import { cargoAmount, recipeById } from '../materials/index.js';
import { batchesOnHand } from '../materials/fabrication.js';
import { nutrilliumOf } from '../nutrillium/index.js';
import { createRng } from '../rng/index.js';
import { departmentsGalaxy, T0 } from '../testing/departments-kit.js';
import { withoutKey } from '../testing/without-key.js';
import { cryoPerMonth } from './cryo.js';
import { tuning } from '../tuning/index.js';
import {
  crewFoodPerYear,
  cryoNt7PerYear,
  foodYearsFor,
  manifestTotal,
  manifestValue,
  rollManifest,
  startingManifest,
  storesOf,
} from './manifest.js';
import { manifestPart } from './view.js';

const ranges = tuning.survival.manifest.value;
const nt = tuning.nutrillium.starting.value;

/** A thousand kits from different streams, with NT-8 and NT-9 anywhere in range. */
function kits(count = 1000) {
  return Array.from({ length: count }, (_, i) => {
    const rng = createRng([i, 7, 11, 13]);
    const nt8 = Math.round(rng.range(nt['nt-8'][0], nt['nt-8'][1]) * 100) / 100;
    const nt9 = Math.round(rng.range(nt['nt-9'][0], nt['nt-9'][1]) * 100) / 100;
    return rollManifest({ nt8, nt9 }, rng);
  });
}

describe('the starting manifest (0047)', () => {
  it('gives every kit the same total value, to a hundredth of a credit (77d)', () => {
    for (const kit of kits()) {
      expect(Math.abs(manifestValue(kit) - manifestTotal())).toBeLessThan(0.01);
    }
  });

  it('keeps every roll in its range, to two decimals', () => {
    const twoDecimals = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;
    for (const kit of kits()) {
      const foodYears = kit.food / crewFoodPerYear();
      const nt7Years = kit.nt7 / cryoNt7PerYear();
      expect(foodYears).toBeGreaterThanOrEqual(ranges.foodYears[0] - 1e-6);
      expect(foodYears).toBeLessThanOrEqual(ranges.foodYears[1] + 1e-6);
      expect(nt7Years).toBeGreaterThanOrEqual(ranges.nt7Years[0] - 1e-3);
      expect(nt7Years).toBeLessThanOrEqual(ranges.nt7Years[1] + 1e-3);
      expect(kit.medpacs).toBeGreaterThanOrEqual(ranges.medpacs[0]);
      expect(kit.medpacs).toBeLessThanOrEqual(ranges.medpacs[1]);
      expect(Number.isInteger(kit.medpacs)).toBe(true);
      expect(kit.credits).toBeGreaterThanOrEqual(500);
      expect(kit.credits).toBeLessThanOrEqual(1500);
      for (const [id, [low, high]] of Object.entries(ranges.cargo)) {
        expect(kit.cargo[id]).toBeGreaterThanOrEqual(low);
        expect(kit.cargo[id]).toBeLessThanOrEqual(high);
      }
      for (const n of [kit.food, kit.nt7, kit.credits, ...Object.values(kit.cargo)]) {
        expect(twoDecimals(n)).toBe(true);
      }
      expect(kit.crew).toBe(90);
      expect(kit.passengers).toBe(2500);
    }
  });

  it('varies the mix: some kits are rich in food and short on NT-7, others the reverse', () => {
    const all = kits();
    const foodYears = all.map((k) => k.food / crewFoodPerYear());
    const nt7Years = all.map((k) => k.nt7 / cryoNt7PerYear());
    expect(Math.max(...foodYears) - Math.min(...foodYears)).toBeGreaterThan(2);
    expect(Math.max(...nt7Years) - Math.min(...nt7Years)).toBeGreaterThan(2);
    const richest = all[foodYears.indexOf(Math.max(...foodYears))];
    const poorest = all[foodYears.indexOf(Math.min(...foodYears))];
    expect(richest?.nt7).toBeLessThan(poorest?.nt7 ?? 0);
  });

  it('fits food and NT-7 in range whatever the other rolls come to (worst cases)', () => {
    const v = tuning.survival.values.value;
    const others = (pick: 0 | 1) =>
      nt['nt-8'][pick] * (v['nt-8'] ?? 0) +
      nt['nt-9'][pick] * (v['nt-9'] ?? 0) +
      ranges.medpacs[pick] * (v['medpac'] ?? 0) +
      ranges.credits[pick] * (v['credit'] ?? 0) +
      Object.entries(ranges.cargo).reduce((sum, [id, r]) => sum + r[pick] * (v[id] ?? 0), 0);
    for (const pick of [0, 1] as const) {
      expect(() => foodYearsFor(manifestTotal() - others(pick))).not.toThrow();
    }
  });

  it('keeps the food guarantee: the lowest roll covers the opening arc for the crew with no hunting (0048)', () => {
    const { years, margin } = tuning.survival.openingArc.value;
    const lowest = Math.min(...kits().map((k) => k.food));
    expect(ranges.foodYears[0]).toBeGreaterThanOrEqual(years * (1 + margin));
    expect(lowest).toBeGreaterThanOrEqual(years * (1 + margin) * crewFoodPerYear() - 0.01);
  });
});

describe('the manifest starting part', () => {
  const state = departmentsGalaxy('manifest-kit', ['a', 'b']);

  it('stows the kit: ship stores, NT-7 with the Nutrillium stock, structural stock in the hold', () => {
    const kit = startingManifest(state, 'a');
    expect(state.stores['a']).toEqual({
      food: kit.food,
      water: 4000,
      oxygen: 1500,
      nitrogen: 1500,
      medpacs: kit.medpacs,
      credits: kit.credits,
      asOf: T0,
      rationing: false,
    });
    const { stock } = nutrilliumOf(state, 'a');
    // Less the cryo bay's first month, paid at arrival (AR-0165).
    expect(stock['nt-7']).toBeCloseTo(kit.nt7 - 2500 * cryoPerMonth(), 6);
    expect(stock['nt-8']).toBe(kit.nt8);
    expect(stock['nt-9']).toBe(kit.nt9);
    for (const [id, kg] of Object.entries(kit.cargo)) {
      expect(cargoAmount(state, 'a', id)).toBe(kg);
    }
  });

  it('rolls each Commander their own kit, of the same value', () => {
    const a = startingManifest(state, 'a');
    const b = startingManifest(state, 'b');
    expect(a.food).not.toBe(b.food);
    expect(manifestValue(a)).toBeCloseTo(manifestValue(b), 2);
  });

  it('is the same kit for a known seed (seed regression)', () => {
    const kit = startingManifest(state, 'a');
    expect({
      food: kit.food,
      nt7: kit.nt7,
      nt8: kit.nt8,
      nt9: kit.nt9,
      medpacs: kit.medpacs,
      credits: kit.credits,
      steel: kit.cargo['steel'],
    }).toMatchInlineSnapshot(`
      {
        "credits": 1281.29,
        "food": 238564.18,
        "medpacs": 20,
        "nt7": 173.55,
        "nt8": 28.49,
        "nt9": 1.87,
        "steel": 9.5,
      }
    `);
  });

  it('leaves the structural stock too thin to build a Structural Frame or draw Wiring', () => {
    for (const id of ['structural-frame', 'wiring']) {
      const recipe = recipeById(id);
      if (recipe === undefined) throw new Error(`No ${id} recipe.`);
      expect(batchesOnHand(state, 'a', recipe)).toBe(0);
    }
  });

  it('rolls the stores again for a Commander who joined before ship stores were stored', () => {
    const before = { ...state, stores: withoutKey(state.stores, 'a') };
    expect(storesOf(before, 'a')).toEqual(state.stores['a']);
  });

  it('shows the manifest and the stores in the view', () => {
    const part = manifestPart(state, 'a');
    expect(part.starting.value).toBeCloseTo(manifestTotal(), 2);
    expect(part.starting.crew).toBe(90);
    expect(part.starting.passengers).toBe(2500);
    expect(part.starting.cargo.map((c) => c.name)).toContain('Steel');
    expect(part.stores.food).toBe(state.stores['a']?.food);
    expect(part.food).toMatchObject({ awake: 90, perYear: 22_500, rationing: false });
    expect(part.passengers).toMatchObject({ cryo: 2500, awake: 0, wakeOrder: 0 });
    expect(part.passengers.nt7PerMonth).toBeCloseTo(25 / 12, 3);
  });
});
