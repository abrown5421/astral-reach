// Consumable boosts (AR-0147; 0102 N1, N2, N4): each names its system; attached to a task they use
// their NT and apply their effect; every task runs without one.
import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { withVessel } from '../travel/index.js';
import { gameRules } from '../rules/index.js';
import { bandSignal, scanBoard } from '../survey/board.js';
import { galaxyOf, surveyedSystem, type SurveyedSystem } from '../survey/generation.js';
import { recordSurvey } from '../survey/knowledge.js';
import { arrivalSystemOf } from '../survey/location.js';
import { scansOf } from '../survey/scans.js';
import {
  advance,
  departmentsGalaxy,
  must,
  send,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { MS_PER_DAY, MS_PER_HOUR, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { BOOST_IDS, BOOSTS, NUTRILLIUM_FACTION_HOOKS } from './boosts.js';
import { LINING_WORN_TIMER, NUTRILLIUM_INCIDENT_TIMER } from './incidents.js';
import { capacityAt, nutrilliumOf, stockAt } from './stock.js';
import { addNutrillium } from './store.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};
const CAPACITY = tuning.nutrillium.containmentCapacity.value;
const kg = (state: GalaxyState, id: 'nt-4' | 'nt-6' | 'nt-1') =>
  stockAt(nutrilliumOf(state, 'a'), state.advancedTo)[id];

describe('the boost registry (0102 N1)', () => {
  it('names each boost’s behavior, systems, effect and numbers', () => {
    expect(BOOSTS.map((b) => b.id)).toEqual([...BOOST_IDS]);
    for (const boost of BOOSTS) {
      expect(['nt-1', 'nt-2', 'nt-3', 'nt-4', 'nt-6'], boost.id).toContain(boost.behavior);
      expect(boost.systems.length, boost.id).toBeGreaterThan(0);
      expect(boost.epic, boost.id).toMatch(/^E\d\d/);
      expect(boost.effect.length, boost.id).toBeGreaterThan(0);
      expect(tuning.nutrillium.boosts.value[boost.id].kg, boost.id).toBeGreaterThan(0);
    }
    // Only boosts whose systems exist attach to tasks now; every one of those kinds is registered.
    for (const kind of BOOSTS.flatMap((b) => b.taskKinds)) {
      expect(Object.keys(rules.tasks.kinds)).toContain(kind);
    }
  });

  it('carries the faction hooks for the internal factions (0102 N4)', () => {
    expect(NUTRILLIUM_FACTION_HOOKS.map((h) => [h.faction, h.stance, h.use])).toEqual([
      ['remembrance', 'displeased', 'bloom-on-people'],
      ['guilds', 'pleased', 'flash-for-mining'],
      ['guard', 'pleased', 'rift-stockpile'],
      ['academy', 'pleased', 'echo-research'],
    ]);
  });
});

/** The arrival system's first body with a scan board, surveyed in detail (so it has points). */
function scanReady(seed: string) {
  let state = departmentsGalaxy(seed, ['a']);
  const system = surveyedSystem(galaxyOf(state), arrivalSystemOf(state, 'a')) as SurveyedSystem;
  const body = system.bodies.find((b) => {
    const board = scanBoard(state, system, b);
    return b.knownOnArrival && board !== undefined && board.veins.length > 0;
  });
  if (body === undefined) throw new Error('no scannable planet');
  state = recordSurvey(state, 'a', system.system.id, body.id, 2, 1);
  state = withVessel(state, 'a', { systemId: system.system.id, bodyId: body.id });
  return {
    state,
    system,
    body,
    board: scanBoard(state, system, body) as NonNullable<ReturnType<typeof scanBoard>>,
  };
}

const scan = (bodyId: string, x: number, boost?: string, band = 'exotic') => ({
  type: 'start-task',
  kind: 'place-scan',
  params: { bodyId, x, y: 3, band, ...(boost === undefined ? {} : { boost }) },
});

describe('Scan Tuning (Echo, NT-4)', () => {
  it('uses its NT-4 and lowers the noise on an exotic-band scan', () => {
    const { state: base, system, body, board } = scanReady('boost-scan');
    const stocked = addNutrillium(base, 'a', 'nt-4', 1, T0).state;
    const deviations = (boost?: string) => {
      let state = stocked;
      const out: number[] = [];
      for (let x = 0; x < 4; x += 1) {
        state = must(world, state, scan(body.id, x, boost), T0 + x * 3 * MS_PER_HOUR).state;
        state = advance(world, state, T0 + (x + 1) * 3 * MS_PER_HOUR).state;
      }
      for (const s of scansOf(state, 'a', system.system.id, body.id)) {
        out.push(Math.abs(s.reading - bandSignal(board, 'exotic', s)));
      }
      return { state, out };
    };
    const plain = deviations();
    const tuned = deviations('echo-scan-tuning');
    const factor = tuning.nutrillium.boosts.value['echo-scan-tuning'].effect;
    for (let i = 0; i < plain.out.length; i += 1) {
      // The same noise draw, scaled (readings round to 0.1 and never fall below zero).
      expect(tuned.out[i] as number).toBeLessThanOrEqual((plain.out[i] as number) * factor + 0.1);
    }
    expect(kg(plain.state, 'nt-4')).toBe(1);
    expect(kg(tuned.state, 'nt-4')).toBeCloseTo(
      1 - 4 * tuning.nutrillium.boosts.value['echo-scan-tuning'].kg,
      9,
    );
  }, 30_000);

  it('is never needed, helps only the exotic band, and needs its NT-4', () => {
    const { state, body } = scanReady('boost-scan');
    expect(send(world, state, scan(body.id, 0), T0).ok).toBe(true);
    const metals = send(world, state, scan(body.id, 0, 'echo-scan-tuning', 'metals'), T0);
    expect(metals.ok || metals.rejection.message).toMatch(/only helps an exotic-band scan/);
    const short = send(world, state, scan(body.id, 0, 'echo-scan-tuning'), T0);
    expect(short.ok || short.rejection.code).toBe('NOT_ALLOWED');
    expect(short.ok || short.rejection.message).toBe('Not enough NT-4 (Echo) for Scan Point.');
    const other = send(world, state, scan(body.id, 0, 'anchor-lining'), T0);
    expect(other.ok || other.rejection.code).toBe('VALIDATION');
  }, 30_000);

  it('gives its NT-4 back if the scan is cancelled', () => {
    const { state: base, body } = scanReady('boost-scan');
    let state = addNutrillium(base, 'a', 'nt-4', 1, T0).state;
    const started = must(world, state, scan(body.id, 0, 'echo-scan-tuning'), T0);
    state = started.state;
    expect(kg(state, 'nt-4')).toBeCloseTo(0.9, 9);
    const taskId = (
      started.events.find((e) => e.kind === 'task-started')?.data as { taskId: string }
    ).taskId;
    state = must(world, state, { type: 'cancel-task', taskId }, T0).state;
    expect(kg(state, 'nt-4')).toBeCloseTo(1, 9);
  }, 30_000);
});

describe('Containment Lining (Anchor, NT-6)', () => {
  it('uses NT-6 for more containment until it wears out, then the incident watch may start', () => {
    let state = departmentsGalaxy('boost-lining', ['a']);
    state = must(world, state, { type: 'set-vent-order', order: 'keep' }, T0).state;
    state = addNutrillium(state, 'a', 'nt-6', 1, T0).state;
    const refused = send(
      world,
      departmentsGalaxy('boost-lining', ['a']),
      { type: 'start-task', kind: 'line-containment' },
      T0,
    );
    expect(refused.ok || refused.rejection.code).toBe('NOT_ALLOWED');

    state = must(world, state, { type: 'start-task', kind: 'line-containment' }, T0).state;
    const lined = tuning.nutrillium.boosts.value['anchor-lining'];
    expect(kg(state, 'nt-6')).toBeCloseTo(1 - lined.kg, 9);
    const done = T0 + toRealMs(tuning.nutrillium.lining.value.time) + MS_PER_HOUR;
    state = advance(world, state, done).state;
    const n = nutrilliumOf(state, 'a');
    expect(capacityAt(n, done)).toBe(CAPACITY + lined.effect);
    expect(state.timers.some((t) => t.kind === LINING_WORN_TIMER)).toBe(true);

    // Fill the lined containment: nothing is outside, so no incident watch.
    state = addNutrillium(
      state,
      'a',
      'nt-1',
      CAPACITY + lined.effect - kg({ ...state, advancedTo: done }, 'nt-6'),
      done,
    ).state;
    expect(state.timers.some((t) => t.kind === NUTRILLIUM_INCIDENT_TIMER)).toBe(false);

    // The lining wears out: capacity drops, stock spills outside, and the watch starts.
    const worn = T0 + toRealMs(tuning.nutrillium.lining.value.lifetime) + MS_PER_DAY;
    const after = advance(world, state, worn);
    expect(after.events.map((e) => e.kind)).toContain('containment-lining-worn');
    expect(capacityAt(nutrilliumOf(after.state, 'a'), worn)).toBe(CAPACITY);
    expect(
      after.state.timers.some((t) => t.kind === NUTRILLIUM_INCIDENT_TIMER) ||
        after.events.some((e) => e.kind === 'nutrillium-incident'),
    ).toBe(true);
  }, 30_000);
});
