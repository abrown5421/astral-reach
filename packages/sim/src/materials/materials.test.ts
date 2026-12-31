// The materials catalog and the cargo hold (AR-0154; 0038, 0043, 0044, 0074).
import { describe, expect, it } from 'vitest';
import { applyAction } from '../actions/index.js';
import { DEV_ACTIONS } from '../dev/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { tuning } from '../tuning/index.js';
import { NUTRILLIUM_IDS } from '../nutrillium/index.js';
import { gameRules } from '../rules/index.js';
import { MATERIAL_RULES, NOT_GENERATED, NUTRILLIUM_ORE, ORE_GRADES } from '../space/index.js';
import { departmentsGalaxy, must, T0, type DepartmentsWorld } from '../testing/departments-kit.js';
import { withJumpDrive } from '../travel/index.js';
import {
  cargoAmount,
  cargoCapacity,
  cargoFree,
  cargoOf,
  cargoUsed,
  COLLECTED_RAW,
  gradedOre,
  isMaterialId,
  loadCargo,
  material,
  MATERIAL_INPUT,
  MATERIALS,
  MaterialSchema,
  returnCargo,
  stockpilesPart,
  takeCargo,
} from './index.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};

function dev(state: GalaxyState, action: Record<string, unknown>) {
  return applyAction(DEV_ACTIONS, state, { commanderId: 'a', ...action }, { now: T0 });
}

describe('the master material list (0043, 0044, 0074)', () => {
  it('parses every material, each ID once', () => {
    for (const m of MATERIALS) expect(MaterialSchema.parse(m), m.id).toEqual(m);
    expect(new Set(MATERIALS.map((m) => m.id)).size).toBe(MATERIALS.length);
    expect(new Set(MATERIALS.map((m) => m.name)).size).toBe(MATERIALS.length);
  });

  it('has 43 raw materials, 35 real and 8 invented, plus Nutrillium ore', () => {
    const raw = MATERIALS.filter((m) => m.tier === 'raw' && m.category !== 'nutrillium');
    expect(raw).toHaveLength(43);
    expect(raw.filter((m) => m.origin === 'real')).toHaveLength(35);
    expect(raw.filter((m) => m.origin === 'invented').map((m) => m.name)).toEqual([
      'Lumenite',
      'Hadalite',
      'Nullstone',
      'Phase Ice',
      'Zephyrium',
      'Ferasilk',
      'Solace Lichen',
      'Relic Alloy',
    ]);
    expect(material(NUTRILLIUM_ORE)).toMatchObject({ category: 'nutrillium', tier: 'raw' });
    // The hold keeps mined Nutrillium ore by grade (AR-0158).
    expect(ORE_GRADES.map((g) => material(gradedOre(g)).name)).toEqual([
      'Residual Nutrillium Ore',
      'Poor Nutrillium Ore',
      'Standard Nutrillium Ore',
      'Rich Nutrillium Ore',
    ]);
  });

  it('lists every raw material the generator places or life and salvage give, with its rarity', () => {
    expect(new Set(COLLECTED_RAW)).toEqual(
      new Set(MATERIALS.filter((m) => m.tier === 'raw').map((m) => m.id)),
    );
    for (const rule of MATERIAL_RULES) expect(material(rule.id).rarity, rule.id).toBe(rule.rarity);
    for (const id of NOT_GENERATED) expect(material(id).rarity, id).not.toBeNull();
    // 0074 76d: Uranium is Uncommon; 76f: Bauxite and Copper Ore are Uncommon.
    expect(['uranium-ore', 'bauxite', 'copper-ore'].map((id) => material(id).rarity)).toEqual([
      'uncommon',
      'uncommon',
      'uncommon',
    ]);
  });

  it('links every processing path to listed materials (or Nutrillium behaviors)', () => {
    const behaviors = new Set<string>(NUTRILLIUM_IDS);
    for (const m of MATERIALS) {
      for (const id of m.refinesInto) expect(isMaterialId(id) || behaviors.has(id), id).toBe(true);
      for (const id of m.from) expect(isMaterialId(id), id).toBe(true);
      if (m.tier === 'raw') expect(m.from).toEqual([]);
      if (m.tier === 'refined') expect(m.from.length, m.id).toBeGreaterThan(0);
      if (m.tier !== 'raw') expect(m.rarity).toBeNull();
    }
    // Branches (0038 67c): silica refines into silicon or glass; silicone needs methane's methyl stock.
    expect(material('silica-sand').refinesInto).toEqual(['silicon', 'glass']);
    expect(material('silicone').from).toEqual(['silicon', 'methyl-stock']);
    // 0074 76b–76c: construction from Regolith and Basalt, potash from Halite.
    expect(material('regolith').refinesInto).toContain('regocrete');
    expect(material('fertilizer').from).toEqual(['phosphate-rock', 'ammonia', 'potash']);
    // Timber is usable as harvested.
    expect(material('timber').asCollected).toBe(true);
    expect(MATERIALS.filter((m) => m.tier === 'component')).toHaveLength(14);
  });
});

/** The galaxy with every hold emptied of the starting manifest's stock (AR-0163). */
const emptyHold = (state: GalaxyState): GalaxyState => ({ ...state, stockpiles: {} });

describe('the cargo hold (0038 67h)', () => {
  it('starts with the manifest’s structural stock, the first cargo tier’s capacity, and more from milestone 2', () => {
    let state = departmentsGalaxy('cargo-tiers', ['a']);
    expect(Object.keys(cargoOf(state, 'a')).sort()).toEqual(
      Object.keys(tuning.survival.manifest.value.cargo).sort(),
    );
    expect(cargoCapacity(state, 'a')).toBe(2000);
    const granted = dev(state, { type: 'grant-dev-milestone', number: 2 });
    if (!granted.ok) throw new Error(granted.rejection.message);
    state = granted.state;
    expect(cargoCapacity(state, 'a')).toBe(5000);
  }, 30_000);

  it('loads only what fits, refuses more when full, and always takes refunds back', () => {
    let state = emptyHold(departmentsGalaxy('cargo-limit', ['a']));
    let loaded = loadCargo(state, 'a', 'iron-ore', 1500);
    expect(loaded.added).toBe(1500);
    loaded = loadCargo(loaded.state, 'a', 'basalt', 800);
    expect(loaded.added).toBe(500);
    state = loaded.state;
    expect(cargoUsed(state, 'a')).toBe(2000);
    expect(cargoFree(state, 'a')).toBe(0);
    expect(loadCargo(state, 'a', 'basalt', 1).added).toBe(0);
    // A refund goes back in even over capacity; then nothing more fits until it's below.
    state = returnCargo(state, 'a', 'iron-ore', 100);
    expect(cargoUsed(state, 'a')).toBe(2100);
    expect(cargoFree(state, 'a')).toBe(0);
    state = takeCargo(state, 'a', 'basalt', 500);
    expect(cargoOf(state, 'a')).toEqual({ 'iron-ore': 1600 });
    expect(() => takeCargo(state, 'a', 'iron-ore', 1601)).toThrow();
    expect(stockpilesPart(state, 'a').vessel).toEqual({
      capacity: 2000,
      used: 1600,
      free: 400,
      items: [
        {
          id: 'iron-ore',
          name: 'Iron Ore',
          category: 'metals-and-minerals',
          tier: 'raw',
          kg: 1600,
        },
      ],
    });
  }, 30_000);

  it('is a task input: taken at the start, given back in full on cancel', () => {
    let state = emptyHold(departmentsGalaxy('cargo-input', ['a']));
    state = withJumpDrive(state, 'a', { stage: 1, damaged: [] });
    for (const action of [
      { type: 'grant-dev-milestone', number: 5 },
      { type: 'grant-dev-materials', material: 'cobalt-ore', amount: 40 },
      { type: 'grant-dev-materials', material: 'nickel-ore', amount: 80 },
    ]) {
      const done = dev(state, action);
      if (!done.ok) throw new Error(done.rejection.message);
      state = done.state;
    }
    const own = state.departments['a'];
    if (own === undefined) throw new Error('no departments');
    state = {
      ...state,
      departments: {
        ...state.departments,
        a: { ...own, engineering: { ...own.engineering, level: 2 } },
      },
    };
    const started = must(
      world,
      state,
      { type: 'start-task', kind: 'upgrade-jump-drive', params: {} },
      T0,
    );
    expect(cargoOf(started.state, 'a')).toEqual({});
    const taskId = started.state.tasks['a']?.running[0]?.id;
    const cancelled = must(world, started.state, { type: 'cancel-task', taskId }, T0);
    expect(cargoOf(cancelled.state, 'a')).toEqual({ 'cobalt-ore': 40, 'nickel-ore': 80 });
    expect(MATERIAL_INPUT.label?.('cobalt-ore')).toBe('Cobalt Ore');
    expect(MATERIAL_INPUT.available(state, 'a', 'no-such-thing')).toBe(0);
  }, 30_000);

  it('takes dev grants only for listed materials, and only what fits', () => {
    const state = emptyHold(departmentsGalaxy('cargo-dev', ['a']));
    const unknown = dev(state, { type: 'grant-dev-materials', material: 'unobtainium', amount: 5 });
    expect(unknown.ok).toBe(false);
    const big = dev(state, { type: 'grant-dev-materials', material: 'regolith', amount: 9000 });
    if (!big.ok) throw new Error(big.rejection.message);
    expect(cargoAmount(big.state, 'a', 'regolith')).toBe(2000);
    expect(big.events.find((e) => e.kind === 'dev-materials-granted')?.data).toEqual({
      material: 'regolith',
      amount: 9000,
      added: 2000,
    });
  }, 30_000);
});
