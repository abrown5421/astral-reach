// Recipes and fabrication (AR-0160; 0060 40j, 0056, 0088, 0061).
import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { gameRules } from '../rules/index.js';
import {
  advance,
  departmentsGalaxy,
  must,
  send,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { tuning } from '../tuning/index.js';
import { isMaterialId, material } from './catalog.js';
import {
  fabricationPart,
  recipeById,
  recipeDepartment,
  recipes,
  REPAIR_PART_RECIPES,
} from './fabrication.js';
import { cargoAmount, loadCargo } from './stockpile.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};

function holding(seed: string, cargo: Record<string, number>): GalaxyState {
  let state = departmentsGalaxy(seed);
  for (const [id, kg] of Object.entries(cargo)) state = loadCargo(state, 'a', id, kg).state;
  return state;
}

function finish(state: GalaxyState) {
  const running = state.tasks['a']?.running ?? [];
  const end = Math.max(...running.map((t) => t.endsAt));
  return { ...advance(world, state, end), end };
}

const refineMaterial = (recipe: string, batches = 1) => ({
  type: 'start-task',
  kind: 'refine-material',
  params: { recipe, batches },
});
const buildComponent = (recipe: string, batches = 1) => ({
  type: 'start-task',
  kind: 'build-component',
  params: { recipe, batches },
});

describe('the recipes (0060 40j, materials.md)', () => {
  it('use listed materials, each once, and never make more mass than goes in', () => {
    const ids = recipes().map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of recipes()) {
      expect(isMaterialId(r.output.id), r.id).toBe(true);
      for (const id of Object.keys(r.inputs)) expect(isMaterialId(id), `${r.id}: ${id}`).toBe(true);
      const mass = Object.values(r.inputs).reduce((a, b) => a + b, 0);
      expect(r.output.kg, r.id).toBeLessThanOrEqual(mass);
      expect(material(r.output.id).tier, r.id).not.toBe('raw');
    }
  });

  it('make refined materials only from what the master list says they come from', () => {
    for (const r of recipes()) {
      const out = material(r.output.id);
      if (out.tier !== 'refined') continue;
      expect(
        Object.keys(r.inputs).some((id) => out.from.includes(id)),
        `${r.id}: ${Object.keys(r.inputs).join(', ')} → ${out.id}`,
      ).toBe(true);
    }
  });

  it('give refined materials to Mining and Refining and components to Engineering', () => {
    const department = (id: string) => {
      const recipe = recipeById(id);
      if (recipe === undefined) throw new Error(`no ${id}`);
      return recipeDepartment(recipe);
    };
    expect(department('steel')).toBe('mining-and-refining');
    expect(department('structural-frame')).toBe('engineering');
    expect(tuning.fabrication.recipes.source).toEqual({ question: 'Q99' });
  });

  it('let the Commander pick a branch: Silica Sand makes Silicon or Glass', () => {
    const fromSand = recipes().filter((r) => Object.hasOwn(r.inputs, 'silica-sand'));
    expect(new Set(fromSand.map((r) => r.output.id))).toEqual(new Set(['silicon', 'glass']));
  });
});

describe('fabrication tasks', () => {
  it('refine a material: the inputs go, the output comes into the hold', () => {
    const state = holding('fab-refine', { 'water-ice': 25 });
    const started = must(world, state, refineMaterial('water', 2), T0);
    expect(cargoAmount(started.state, 'a', 'water-ice')).toBeCloseTo(5, 6);
    const task = started.state.tasks['a']?.running[0];
    expect(task?.lead).toBe('mining-and-refining');
    const done = finish(started.state);
    expect(cargoAmount(done.state, 'a', 'water')).toBeCloseTo(18, 6);
    const readouts = done.events
      .filter((e) => e.kind === 'task-completed')
      .map((e) => (e.data as { readouts: Record<string, unknown> }).readouts)
      .at(-1);
    expect(readouts).toMatchObject({ material: 'water', name: 'Water', kg: 18, lost: 0 });
  });

  it('take longer for more batches', () => {
    const state = holding('fab-time', { 'water-ice': 40 });
    const one = must(world, state, refineMaterial('water', 1), T0).state.tasks['a']?.running[0];
    const four = must(world, state, refineMaterial('water', 4), T0).state.tasks['a']?.running[0];
    expect((four?.endsAt ?? 0) - T0).toBeGreaterThan(3 * ((one?.endsAt ?? 0) - T0));
  });

  it('build a component with Engineering', () => {
    const state = holding('fab-build', { steel: 20, aluminum: 10 });
    const started = must(world, state, buildComponent('structural-frame'), T0);
    expect(started.state.tasks['a']?.running[0]?.lead).toBe('engineering');
    const done = finish(started.state);
    expect(cargoAmount(done.state, 'a', 'structural-frame')).toBeCloseTo(25, 6);
    // Only the starting manifest's structural stock is left (AR-0163).
    expect(cargoAmount(done.state, 'a', 'steel')).toBeCloseTo(
      cargoAmount(state, 'a', 'steel') - 20,
      6,
    );
  });

  it('refuse what can’t run: missing inputs, the wrong department, a holding’s facility', () => {
    const state = holding('fab-refuse', { iron: 20, chromium: 5, nickel: 5, copper: 5 });
    const short = send(world, state, refineMaterial('water'), T0);
    expect(short.ok).toBe(false);
    const wrong = send(world, state, refineMaterial('wiring'), T0);
    expect(wrong.ok || wrong.rejection.message).toMatch(/Engineering runs it/);
    const wrongWay = send(world, state, buildComponent('steel'), T0);
    expect(wrongWay.ok || wrongWay.rejection.message).toMatch(/Mining and Refining runs it/);
    const holdingOnly = send(world, state, refineMaterial('stainless-steel'), T0);
    expect(holdingOnly.ok || holdingOnly.rejection.message).toMatch(
      /needs a Fabricator at a holding/,
    );
    const unknown = send(world, state, refineMaterial('unobtainium'), T0);
    expect(unknown.ok || unknown.rejection.message).toBe('No such recipe.');
  });

  it('show on the board with how many batches the hold covers', () => {
    const state = holding('fab-view', { 'water-ice': 25 });
    const view = fabricationPart(state, 'a');
    const water = view.recipes.find((r) => r.id === 'water');
    expect(water).toMatchObject({ kind: 'refine-material', available: true, batchesOnHand: 2 });
    expect(water?.inputs).toEqual([{ id: 'water-ice', name: 'Water Ice', kg: 10 }]);
    expect(view.recipes.find((r) => r.id === 'structural-frame')?.batchesOnHand).toBe(0);
    expect(view.recipes.find((r) => r.id === 'stainless-steel')?.available).toBe(false);
  });
});

describe('the jump drive repair parts (0056, 0088, 0061)', () => {
  it('have recipes, all made on the vessel from what every arrival system guarantees', () => {
    // The arrival floors (Q115): water ice, bauxite, copper ore, iron ore, silica sand, regolith.
    const guaranteed = [
      'water-ice',
      'bauxite',
      'copper-ore',
      'iron-ore',
      'silica-sand',
      'regolith',
    ];
    const makeable = new Set(guaranteed);
    for (let grew = true; grew;) {
      grew = false;
      for (const r of recipes()) {
        if (r.facility !== 'vessel' || makeable.has(r.output.id)) continue;
        if (Object.keys(r.inputs).every((id) => makeable.has(id))) {
          makeable.add(r.output.id);
          grew = true;
        }
      }
    }
    for (const [part, components] of Object.entries(REPAIR_PART_RECIPES)) {
      for (const [component, ids] of Object.entries(components ?? {})) {
        expect(makeable.has(component), `${part}: ${component}`).toBe(true);
        for (const id of ids) expect(recipeById(id)?.output.id, id).toBe(component);
      }
    }
    expect(Object.keys(REPAIR_PART_RECIPES).sort()).toEqual([
      'coolant-loop',
      'power-coupling',
      'radiation-shielding',
      'structural-frame',
    ]);
  });
});
