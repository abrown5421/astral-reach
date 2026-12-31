// Nutrillium stock and containment (AR-0146; 0102 N2, 0060 40d): closed-form decay outside
// containment, incidents only over capacity, venting by command and by standing order.
import { withoutKey } from '../testing/without-key.js';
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
import { gameDays, MS_PER_DAY, MS_PER_HOUR, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { NUTRILLIUM_INCIDENT_TIMER } from './incidents.js';
import { NUTRILLIUM_INPUT } from './input.js';
import { capacityAt, containedOf, nutrilliumOf, settle, stockAt, withNutrillium } from './stock.js';
import { addNutrillium, takeNutrillium } from './store.js';
import { nutrilliumPart } from './view.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};
const CAPACITY = tuning.nutrillium.containmentCapacity.value;
const HALF = (id: 'nt-1' | 'nt-2' | 'nt-3' | 'nt-4' | 'nt-6') =>
  toRealMs(tuning.nutrillium.halfLives.value[id]);

/** A galaxy whose Commander keeps every byproduct (no venting), with `kg` of each behavior added. */
function keeping(stock: Partial<Record<'nt-1' | 'nt-3' | 'nt-5' | 'nt-6', number>>, seed = 'nt') {
  let state = departmentsGalaxy(seed, ['a']);
  state = must(world, state, { type: 'set-vent-order', order: 'keep' }, T0).state;
  for (const [id, kg] of Object.entries(stock)) {
    state = addNutrillium(state, 'a', id as 'nt-1', kg, T0, { byproduct: true }).state;
  }
  return state;
}

const incidentTimers = (state: GalaxyState) =>
  state.timers.filter((t) => t.kind === NUTRILLIUM_INCIDENT_TIMER);

describe('starting stock (travel.md)', () => {
  it('rolls NT-8 and NT-9 within their ranges, to two decimals, and nothing else', () => {
    for (const seed of ['nt-start-1', 'nt-start-2', 'nt-start-3']) {
      const state = departmentsGalaxy(seed, ['a']);
      const n = nutrilliumOf(state, 'a');
      const burn = n.stock['nt-8'] as number;
      const fold = n.stock['nt-9'] as number;
      expect(burn).toBeGreaterThanOrEqual(20);
      expect(burn).toBeLessThanOrEqual(30);
      expect(fold).toBeGreaterThanOrEqual(1);
      expect(fold).toBeLessThanOrEqual(3);
      expect(Math.round(burn * 100) / 100).toBe(burn);
      // NT-7 comes aboard with the starting manifest (AR-0163).
      expect(Object.keys(n.stock).sort()).toEqual(['nt-7', 'nt-8', 'nt-9']);
    }
  });

  it('gives Commanders from before Nutrillium the same roll, as of when they joined', () => {
    const state = departmentsGalaxy('nt-start-1', ['a']);
    const stored = nutrilliumOf(state, 'a');
    const before: GalaxyState = { ...state, nutrillium: {} };
    // The manifest's NT-7 isn't part of the Nutrillium roll (AR-0163).
    expect(nutrilliumOf(before, 'a')).toEqual({
      ...stored,
      stock: withoutKey(stored.stock, 'nt-7'),
    });
  });
});

describe('containment (0060 40d)', () => {
  it('holds the bottom of the ladder first, as much as fits', () => {
    const stock = { ...stockAt(nutrilliumOf(keeping({}), 'a'), T0), 'nt-1': 3, 'nt-3': 4 };
    expect(containedOf(stock, CAPACITY)).toMatchObject({ 'nt-1': 3, 'nt-3': CAPACITY - 3 });
  });
});

describe('decay (0102 N2)', () => {
  it('leaves contained stock, NT-5 and NT-7 to NT-9 alone for good', () => {
    const state = keeping({ 'nt-1': 2, 'nt-6': 2 });
    const n = nutrilliumOf(state, 'a');
    const later = stockAt(n, T0 + 400 * MS_PER_DAY);
    expect(later['nt-1']).toBe(2);
    expect(later['nt-6']).toBe(2);
    expect(later['nt-8']).toBe(n.stock['nt-8']);
    const rift = keeping({ 'nt-5': CAPACITY + 3 });
    expect(stockAt(nutrilliumOf(rift, 'a'), T0 + 400 * MS_PER_DAY)['nt-5']).toBe(CAPACITY + 3);
  });

  it('halves what sits outside containment every half-life, fastest at the bottom', () => {
    const state = keeping({ 'nt-1': CAPACITY + 4 });
    const n = nutrilliumOf(state, 'a');
    expect(stockAt(n, T0 + HALF('nt-1'))['nt-1']).toBeCloseTo(CAPACITY + 2, 9);
    expect(stockAt(n, T0 + 2 * HALF('nt-1'))['nt-1']).toBeCloseTo(CAPACITY + 1, 9);
    const anchor = keeping({ 'nt-6': CAPACITY + 4 });
    expect(stockAt(nutrilliumOf(anchor, 'a'), T0 + HALF('nt-1'))['nt-6']).toBeGreaterThan(
      CAPACITY + 2,
    );
    expect(HALF('nt-1')).toBeLessThan(HALF('nt-2'));
    expect(HALF('nt-4')).toBeLessThan(HALF('nt-6'));
  });

  it('matches the closed form over any gap, however often it is settled on the way', () => {
    const state = keeping({ 'nt-1': 3, 'nt-3': 4, 'nt-6': 2 });
    const n = nutrilliumOf(state, 'a');
    for (const gap of [MS_PER_HOUR, MS_PER_DAY, 9 * MS_PER_DAY, 40 * MS_PER_DAY]) {
      const direct = stockAt(n, T0 + gap);
      let stepped = n;
      for (const step of [0.13, 0.4, 0.77]) stepped = settle(stepped, T0 + Math.round(gap * step));
      const viaSteps = stockAt(stepped, T0 + gap);
      for (const id of ['nt-1', 'nt-3', 'nt-6'] as const) {
        expect(viaSteps[id], `${id} after ${String(gap)} ms`).toBeCloseTo(direct[id], 9);
      }
      // Contained amounts never decay, so stock never falls below them.
      expect(direct['nt-1']).toBe(3);
      expect(direct['nt-3']).toBeGreaterThanOrEqual(2);
    }
  });

  it('drops uncontained stock once it decays below a gram', () => {
    const state = keeping({ 'nt-1': CAPACITY + 1 });
    const n = nutrilliumOf(state, 'a');
    expect(stockAt(n, T0 + 20 * HALF('nt-1'))['nt-1']).toBe(CAPACITY);
  });

  it('counts linings until they wear out', () => {
    const state = keeping({ 'nt-1': CAPACITY + 2 });
    const n = { ...nutrilliumOf(state, 'a'), linings: [{ capacity: 2, until: T0 + HALF('nt-1') }] };
    expect(capacityAt(n, T0)).toBe(CAPACITY + 2);
    // Fully contained until the lining wears out, then the 2 kg outside starts halving.
    expect(stockAt(n, T0 + HALF('nt-1'))['nt-1']).toBe(CAPACITY + 2);
    expect(stockAt(n, T0 + 2 * HALF('nt-1'))['nt-1']).toBeCloseTo(CAPACITY + 1, 9);
    expect(settle(n, T0 + 2 * HALF('nt-1')).linings).toEqual([]);
  });
});

describe('incidents (0060 40d)', () => {
  it('never come while everything fits in containment', () => {
    let state = keeping({ 'nt-1': CAPACITY });
    expect(incidentTimers(state)).toEqual([]);
    const events = advance(world, state, T0 + 30 * MS_PER_DAY).events;
    expect(events.filter((e) => e.kind === 'nutrillium-incident')).toEqual([]);
    state = addNutrillium(state, 'a', 'nt-8', 5, T0).state;
    expect(incidentTimers(state)).toEqual([]);
  });

  it('come over capacity, cost only uncontained stock, and stop when the excess is gone', () => {
    const state = keeping({ 'nt-1': CAPACITY + 3, 'nt-5': 1 }, 'nt-incident');
    expect(incidentTimers(state)).toHaveLength(1);
    const before = nutrilliumOf(state, 'a');
    const after = advance(world, state, T0 + 30 * MS_PER_DAY);
    const incidents = after.events.filter((e) => e.kind === 'nutrillium-incident');
    expect(incidents.length).toBeGreaterThan(0);
    for (const e of incidents) {
      const data = e.data as { behavior: string; lost: number; injuries: number };
      expect(['nt-1', 'nt-5']).toContain(data.behavior);
      expect(data.lost).toBeGreaterThan(0);
      expect(data.injuries).toBeGreaterThanOrEqual(0);
      expect(data.injuries).toBeLessThanOrEqual(tuning.nutrillium.incidents.value.maxInjuries);
    }
    const end = stockAt(nutrilliumOf(after.state, 'a'), T0 + 30 * MS_PER_DAY);
    expect(end['nt-1']).toBe(CAPACITY);
    expect(end['nt-8']).toBe(before.stock['nt-8']);
    expect(end['nt-9']).toBe(before.stock['nt-9']);
    // NT-5 doesn't decay, so it's lost only to incidents; the watch ends once too little is left
    // outside containment to risk one.
    const minimum = tuning.nutrillium.incidents.value.minimum;
    expect(end['nt-5']).toBeLessThan(minimum);
    expect(incidentTimers(after.state)).toEqual([]);
  });

  it('are the same whether time is advanced at once or hour by hour', () => {
    const state = keeping({ 'nt-1': CAPACITY + 3, 'nt-3': 2 }, 'nt-catch-up');
    const end = T0 + 10 * MS_PER_DAY;
    const leap = advance(world, state, end);
    let watched = state;
    const events = [];
    for (let now = T0 + MS_PER_HOUR; now <= end; now += MS_PER_HOUR) {
      const step = advance(world, watched, now);
      watched = step.state;
      events.push(...step.events);
    }
    expect(watched.nutrillium).toEqual(leap.state.nutrillium);
    expect(events.map((e) => e.data)).toEqual(leap.events.map((e) => e.data));
  });
});

describe('venting (0060 40d)', () => {
  it('vents some or all of a behavior, free and instant', () => {
    let state = keeping({ 'nt-1': 3 });
    state = must(world, state, { type: 'vent-nutrillium', behavior: 'nt-1', amount: 1 }, T0).state;
    expect(stockAt(nutrilliumOf(state, 'a'), T0)['nt-1']).toBeCloseTo(2, 9);
    const all = must(world, state, { type: 'vent-nutrillium', behavior: 'nt-1' }, T0);
    expect(stockAt(nutrilliumOf(all.state, 'a'), T0)['nt-1']).toBe(0);
    expect(all.events.at(-1)).toMatchObject({
      kind: 'nutrillium-vented',
      data: { behavior: 'nt-1', amount: 2 },
    });
  });

  it('refuses nothing to vent, too much, and the stable behaviors', () => {
    const state = keeping({ 'nt-1': 1 });
    const none = send(world, state, { type: 'vent-nutrillium', behavior: 'nt-2' }, T0);
    expect(none.ok || none.rejection.code).toBe('CONFLICT');
    const much = send(world, state, { type: 'vent-nutrillium', behavior: 'nt-1', amount: 5 }, T0);
    expect(much.ok || much.rejection.code).toBe('VALIDATION');
    const fold = send(world, state, { type: 'vent-nutrillium', behavior: 'nt-9' }, T0);
    expect(fold.ok || fold.rejection.code).toBe('VALIDATION');
  });

  it('ends the incident watch when the excess is vented', () => {
    let state = keeping({ 'nt-1': CAPACITY + 2 });
    expect(incidentTimers(state)).toHaveLength(1);
    state = must(world, state, { type: 'vent-nutrillium', behavior: 'nt-1', amount: 2 }, T0).state;
    const after = advance(world, state, T0 + 30 * MS_PER_DAY);
    expect(after.events.filter((e) => e.kind === 'nutrillium-incident')).toEqual([]);
    expect(incidentTimers(after.state)).toEqual([]);
  });

  it('follows the vent order for byproducts: vent the overflow by default, all, or keep', () => {
    const fresh = departmentsGalaxy('nt-order', ['a']);
    expect(nutrilliumOf(fresh, 'a').ventOrder).toBe('vent-overflow');
    const overflow = addNutrillium(fresh, 'a', 'nt-1', CAPACITY + 2, T0, { byproduct: true });
    expect(overflow.vented).toBeCloseTo(2, 9);
    expect(incidentTimers(overflow.state)).toEqual([]);

    const ventAll = must(world, fresh, { type: 'set-vent-order', order: 'vent-all' }, T0).state;
    expect(addNutrillium(ventAll, 'a', 'nt-3', 1, T0, { byproduct: true }).vented).toBe(1);
    // Only unstable byproducts are vented; NT-8 is always kept.
    expect(addNutrillium(ventAll, 'a', 'nt-8', 1, T0, { byproduct: true }).vented).toBe(0);

    const kept = keeping({ 'nt-1': CAPACITY + 2 });
    expect(stockAt(nutrilliumOf(kept, 'a'), T0)['nt-1']).toBe(CAPACITY + 2);
  });
});

describe('as a task input (AR-0102)', () => {
  it('counts, takes and gives back stock by behavior', () => {
    const state = departmentsGalaxy('nt-input', ['a']);
    const burn = NUTRILLIUM_INPUT.available(state, 'a', 'nt-8');
    expect(burn).toBe(nutrilliumOf(state, 'a').stock['nt-8']);
    expect(NUTRILLIUM_INPUT.available(state, 'a', 'iron-ore')).toBe(0);
    const taken = NUTRILLIUM_INPUT.take(state, 'a', 'nt-8', 2, T0);
    expect(NUTRILLIUM_INPUT.available(taken, 'a', 'nt-8')).toBeCloseTo(burn - 2, 9);
    const back = NUTRILLIUM_INPUT.give(taken, 'a', 'nt-8', 2, T0);
    expect(NUTRILLIUM_INPUT.available(back, 'a', 'nt-8')).toBeCloseTo(burn, 9);
    expect(takeNutrillium(state, 'a', 'nt-9', 99, T0).nutrillium.a?.stock['nt-9']).toBeUndefined();
  });
});

describe('the view', () => {
  it('shows every behavior now, what containment holds and what sits outside', () => {
    const state = keeping({ 'nt-1': CAPACITY + 2 });
    const later = { ...state, advancedTo: T0 + HALF('nt-1') };
    const part = nutrilliumPart(later, 'a');
    expect(part.behaviors.map((b) => b.name)).toEqual([
      'Flash',
      'Static',
      'Bloom',
      'Echo',
      'Rift',
      'Anchor',
      'Slow',
      'Burn',
      'Fold',
    ]);
    expect(part.behaviors[0]).toMatchObject({
      id: 'nt-1',
      amount: CAPACITY + 1,
      contained: CAPACITY,
      uncontained: 1,
      unstable: true,
      halfLife: gameDays(30),
    });
    expect(part.behaviors[8]).toMatchObject({ id: 'nt-9', unstable: false, halfLife: null });
    expect(part).toMatchObject({
      capacity: CAPACITY,
      used: CAPACITY,
      overCapacity: 1,
      ventOrder: 'keep',
    });
  });

  it('starts every galaxy with no stored Nutrillium', () => {
    expect(
      withNutrillium(
        departmentsGalaxy('nt-x', []),
        'a',
        nutrilliumOf(departmentsGalaxy('nt-x', ['a']), 'a'),
      ).nutrillium.a,
    ).toBeDefined();
    expect(departmentsGalaxy('nt-x', []).nutrillium).toEqual({});
  });
});
