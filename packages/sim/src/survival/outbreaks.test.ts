// Outbreaks (AR-0168; 0041, 0042, 0062 92f).
import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../commands/index.js';
import { favorOf } from '../favor/change.js';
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
import { MS_PER_DAY, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { awakeHeadcount } from './food.js';
import { HUNT_EXPOSURE_HOOKS, landedExposure } from './exposure-hooks.js';
import { storesOf } from './manifest.js';
import {
  carryToEnclave,
  ENCLAVE_INFECTED_EVENT,
  expose,
  exposureChance,
  levelOf,
  OFFLINE_CAP_STEP,
  OUTBREAK_CLEARED_EVENT,
  OUTBREAK_HELD_EVENT,
  OUTBREAK_STARTED_EVENT,
  OUTBREAK_WORSENED_EVENT,
  outbreakDoses,
  outbreakOutputLoss,
  outbreaksOf,
  startOutbreak,
} from './outbreaks.js';
import { galaxyPathogens, INFECTION_TYPES, type Pathogen } from './pathogens.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};
const o = tuning.survival.outbreaks.value;
const HALF = toRealMs(o.halfStep);

/** A Commander who is here and has been for a while, so the offline cap doesn't apply. */
function present(state: GalaxyState, until: number): GalaxyState {
  const a = state.commanders['a'];
  if (a === undefined) throw new Error('no commander');
  return {
    ...state,
    commanders: {
      ...state.commanders,
      a: { ...a, lastVisitAt: until, returnedAt: T0 - MS_PER_DAY },
    },
  };
}

/** The galaxy's pathogen least likely to clear up on its own, starting at `virulence`. */
function stubborn(state: GalaxyState, virulence = 1): Pathogen {
  const sorted = [...galaxyPathogens(state)].sort((x, y) => x.clearChance - y.clearChance);
  const base = sorted[0];
  if (base === undefined) throw new Error('no pathogens');
  return { ...base, virulence };
}

const kinds = (events: readonly { readonly kind: string }[]) => events.map((e) => e.kind);
const steps = (events: readonly GameEvent[]) =>
  events
    .filter((e) => e.kind === OUTBREAK_WORSENED_EVENT)
    .map((e) => (e.data as { step: number }).step);

describe('pathogens (0041 79k)', () => {
  it('are seeded per galaxy: the same seed, the same diseases, of all three types', () => {
    const a = galaxyPathogens(departmentsGalaxy('path-a', ['a']));
    expect(galaxyPathogens(departmentsGalaxy('path-a', ['a']))).toEqual(a);
    expect(galaxyPathogens(departmentsGalaxy('path-b', ['a']))).not.toEqual(a);
    expect(a).toHaveLength(o.pathogens.perType * 3);
    for (const type of INFECTION_TYPES) expect(a.some((p) => p.type === type)).toBe(true);
    expect(a.some((p) => p.tier === 0)).toBe(true);
    for (const p of a) {
      expect(p.virulence).toBeGreaterThanOrEqual(1);
      expect(p.virulence).toBeLessThanOrEqual(3);
    }
  });
});

describe('exposure (0042 80a)', () => {
  it('follows base × similarity × (1 − resistance)', () => {
    const state = departmentsGalaxy('exp-formula', ['a']);
    expect(exposureChance(state, 'a', { source: 'hunting', similarity: 0.8 }, 'viral')).toBeCloseTo(
      0.1 * 0.8,
      9,
    );
    expect(
      exposureChance(state, 'a', { source: 'landing', similarity: 0.5 }, 'fungal', () => 0.3),
    ).toBeCloseTo(0.05 * 0.5 * 0.7, 9);
  });

  it('starts outbreaks about as often as the formula says, seeded per exposure', () => {
    const state = departmentsGalaxy('exp-rate', ['a']);
    let hits = 0;
    const tries = 2000;
    for (let i = 0; i < tries; i++) {
      const done = expose(
        state,
        'a',
        { source: 'hunting', similarity: 1, key: `k${String(i)}` },
        T0,
      );
      if (kinds(done.events).includes(OUTBREAK_STARTED_EVENT)) hits += 1;
    }
    expect(hits / tries).toBeGreaterThan(0.07);
    expect(hits / tries).toBeLessThan(0.13);
    // Seeded: the same exposure, the same result.
    const one = expose(state, 'a', { source: 'hunting', similarity: 1, key: 'k1' }, T0);
    expect(expose(state, 'a', { source: 'hunting', similarity: 1, key: 'k1' }, T0)).toEqual(one);
    // Life with nothing in common passes nothing on.
    expect(expose(state, 'a', { source: 'hunting', similarity: 0, key: 'k1' }, T0).events).toEqual(
      [],
    );
  });

  it('wires hunting, eating and landings to exposure', () => {
    const state = departmentsGalaxy('exp-hooks', ['a']);
    let started = 0;
    for (let i = 0; i < 300; i++) {
      const done = HUNT_EXPOSURE_HOOKS.exposed(
        state,
        'a',
        { speciesId: `sp${String(i)}`, similarity: 1, eaten: true },
        T0,
      );
      started += done.events.filter((e) => e.kind === OUTBREAK_STARTED_EVENT).length;
    }
    expect(started).toBeGreaterThan(0);
    // A body with no life exposes no one.
    const landed = landedExposure(state, 'a', { systemId: 'nowhere', bodyId: 'b1', now: T0 });
    expect(landed.events).toEqual([]);
  });
});

describe('the course of an outbreak (0042 80b–80c)', () => {
  it('rises a half-step about every 3 real hours while the Commander is here', () => {
    const base = present(departmentsGalaxy('course-rise', ['a']), T0 + 10 * MS_PER_DAY);
    const started = startOutbreak(base, 'a', stubborn(base, 1), 'hunting', T0);
    expect(outbreaksOf(started.state, 'a').list[0]).toMatchObject({ step: 1, held: false });
    const later = advance(world, started.state, T0 + 6 * HALF + 1);
    expect(steps(later.events)).toEqual([2, 3, 4, 5, 6, 7]);
    expect(levelOf(7)).toBe('critical');
    expect(outbreakOutputLoss(later.state, 'a')).toBe(o.outputLoss.critical);
  }, 60_000);

  it('can clear up on its own while Mild', () => {
    const base = present(departmentsGalaxy('course-clear', ['a']), T0 + 10 * MS_PER_DAY);
    // Seeded: across the galaxy's pathogens, some clear up at their first half-step.
    const cleared = galaxyPathogens(base).filter((p) => {
      const started = startOutbreak(base, 'a', { ...p, virulence: 1 }, 'landing', T0);
      const later = advance(world, started.state, T0 + HALF + 1);
      return kinds(later.events).includes(OUTBREAK_CLEARED_EVENT);
    });
    expect(cleared.length).toBeGreaterThan(0);
    // Never from Serious up.
    const serious = startOutbreak(base, 'a', stubborn(base, 3), 'landing', T0);
    const later = advance(world, serious.state, T0 + 4 * HALF + 1);
    expect(kinds(later.events)).not.toContain(OUTBREAK_CLEARED_EVENT);
  }, 60_000);

  it('never rises above Serious over a week offline, and never empties the ship (0062 92f)', () => {
    const base = departmentsGalaxy('course-offline', ['a']);
    const start = awakeHeadcount(base, 'a');
    const started = startOutbreak(base, 'a', stubborn(base, 3), 'eating', T0);
    const week = advance(world, started.state, T0 + 7 * MS_PER_DAY);
    expect(Math.max(0, ...steps(week.events))).toBeLessThanOrEqual(OFFLINE_CAP_STEP);
    expect(outbreaksOf(week.state, 'a').list[0]?.step).toBe(OFFLINE_CAP_STEP);
    expect(kinds(week.events).filter((k) => k === OUTBREAK_HELD_EVENT)).toHaveLength(1);
    // At Serious, deaths are a chance of one a half-step: a week costs a handful at most.
    expect(awakeHeadcount(week.state, 'a')).toBeGreaterThan(start * 0.6);
    // Back and present: it rises again.
    const back = present(week.state, T0 + 30 * MS_PER_DAY);
    const after = advance(world, back, T0 + 7 * MS_PER_DAY + HALF + 1);
    expect(steps(after.events)).toEqual([OFFLINE_CAP_STEP + 1]);
  }, 120_000);

  it('starts no higher than Serious, and harder with the milestone tier', () => {
    const base = departmentsGalaxy('course-start', ['a']);
    const started = startOutbreak(base, 'a', stubborn(base, 3), 'trade', T0);
    expect(outbreaksOf(started.state, 'a').list[0]?.step).toBe(3);
    expect(levelOf(3)).toBe('serious');
  });

  it('costs favor with the Commander’s own people from Serious up', () => {
    const base = present(departmentsGalaxy('course-favor', ['a']), T0 + 10 * MS_PER_DAY);
    const before = favorOf(base, 'a').holders['crew']?.value ?? 0;
    const started = startOutbreak(base, 'a', stubborn(base, 3), 'hunting', T0);
    const later = advance(world, started.state, T0 + 2 * HALF + 1);
    expect(favorOf(later.state, 'a').holders['crew']?.value ?? 0).toBeLessThan(before);
  }, 60_000);
});

describe('treatment with Medpacs (0042 80e)', () => {
  const treat = (outbreakId: string) => ({
    type: 'start-task',
    kind: 'treat-outbreak',
    params: { outbreakId },
  });

  it('spends doses by headcount and lowers it a half-step; below step 1 it’s cured', () => {
    const base = present(departmentsGalaxy('treat-ob', ['a']), T0 + 10 * MS_PER_DAY);
    const started = startOutbreak(base, 'a', stubborn(base, 2), 'hunting', T0).state;
    const id = outbreaksOf(started, 'a').list[0]?.id ?? '';
    const doses = outbreakDoses(started, 'a');
    expect(doses).toBe(Math.ceil(awakeHeadcount(started, 'a') * o.dosesPerPerson));
    const first = must(world, started, treat(id), T0);
    expect(storesOf(first.state, 'a').medpacs).toBe(storesOf(started, 'a').medpacs - doses);
    const twice = send(world, first.state, treat(id), T0);
    expect(twice.ok || twice.rejection.message).toBe('Medical is treating it already.');
    const end = (s: GalaxyState) => Math.max(...(s.tasks['a']?.running ?? []).map((t) => t.endsAt));
    const once = advance(world, first.state, end(first.state) + 1);
    expect(outbreaksOf(once.state, 'a').list[0]?.step).toBe(1);
    const second = must(world, once.state, treat(id), end(first.state) + 1);
    const cured = advance(world, second.state, end(second.state) + 1);
    expect(outbreaksOf(cured.state, 'a').list).toEqual([]);
    const gone = send(world, cured.state, treat(id), end(second.state) + 1);
    expect(gone.ok || gone.rejection.message).toBe('There is no such outbreak.');
  }, 60_000);
});

describe('Enclaves (0041 79a)', () => {
  it('lose favor with a Commander whose crew infects them, once met', () => {
    const base = departmentsGalaxy('enclave-sick', ['a']);
    const sick = startOutbreak(base, 'a', stubborn(base, 2), 'hunting', T0).state;
    // Unmet: nothing happens.
    expect(
      carryToEnclave(sick, 'a', { enclaveHolderId: 'enclave-x', similarity: 1, key: 'k' }, T0)
        .infected,
    ).toBe(false);
    const ari = favorOf(sick, 'a').holders['ari'];
    if (ari === undefined) throw new Error('no ari');
    const favor = favorOf(sick, 'a');
    const met: GalaxyState = {
      ...sick,
      favor: {
        ...sick.favor,
        a: {
          ...favor,
          holders: { ...favor.holders, 'enclave-x': { ...ari, kind: 'enclave', value: 50 } },
        },
      },
    };
    let infected = 0;
    let state = met;
    for (let i = 0; i < 200 && infected === 0; i++) {
      const done = carryToEnclave(
        state,
        'a',
        { enclaveHolderId: 'enclave-x', similarity: 1, key: `visit-${String(i)}` },
        T0,
      );
      if (done.infected) {
        infected += 1;
        expect(kinds(done.events)).toContain(ENCLAVE_INFECTED_EVENT);
        state = done.state;
      }
    }
    expect(infected).toBe(1);
    expect(favorOf(state, 'a').holders['enclave-x']?.value ?? 50).toBeLessThan(50);
    // Healthy crews carry nothing.
    expect(
      carryToEnclave(base, 'a', { enclaveHolderId: 'enclave-x', similarity: 1, key: 'k' }, T0)
        .infected,
    ).toBe(false);
  });
});
