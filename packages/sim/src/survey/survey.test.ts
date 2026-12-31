// Surveying as a whole (AR-0145; 0100, 0054, 0078, 0061): pinned outputs for a known seed, views
// that never leak what a Commander hasn't found, catch-up across long gaps, and a scan puzzle that
// can always be solved with the smallest budget it grants.
import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { withVessel } from '../travel/index.js';
import { gameRules } from '../rules/index.js';
import {
  advance,
  departmentsGalaxy,
  must,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { MS_PER_DAY, MS_PER_HOUR } from '../time/index.js';
import { budgetPerSurvey, scanBoard, type ScanBoard } from './board.js';
import { galaxyOf, surveyedSystem, type SurveyedSystem } from './generation.js';
import { knowledgeOf, recordFound, recordSurvey } from './knowledge.js';
import { arrivalSystemOf, STAND_IN_LOCATION } from './location.js';
import { struckDeposits } from './samples.js';
import { scanBudget, scanReading } from './scans.js';
import { sweepSystem } from './sweep.js';
import { knowledgePart } from './view.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};

function arrival(state: GalaxyState): SurveyedSystem {
  return surveyedSystem(galaxyOf(state), arrivalSystemOf(state, 'a')) as SurveyedSystem;
}

/** The arrival system's first body with region deposits on its scan board. */
function scannable(state: GalaxyState) {
  const system = arrival(state);
  for (const body of system.bodies) {
    const board = scanBoard(state, system, body);
    if (board !== undefined && board.veins.length > 0) return { system, body, board };
  }
  return undefined;
}

const viewOf = (state: GalaxyState, commanderId = 'a') =>
  knowledgePart(state, commanderId, STAND_IN_LOCATION);

describe('seed regression (a known seed gives known output)', () => {
  const state = departmentsGalaxy('survey-regression', ['a']);

  it('pins one System Sweep', () => {
    const system = arrival(state);
    const sweep = sweepSystem(state, 'a', system, STAND_IN_LOCATION, 1);
    expect({
      system: system.system.id,
      found: sweep.found.map((b) => b.id),
      moreMayRemain: sweep.moreMayRemain,
    }).toMatchInlineSnapshot(`
      {
        "found": [
          "b1",
          "b1-m1",
          "b3",
          "b3-m1",
          "b5-m1",
          "b5-m2",
          "b5-m3",
          "b5-m4",
          "b5-m5",
          "b6-m1",
          "b6-m2",
          "b6-m3",
          "b6-m4",
          "b7-m1",
          "b7-m2",
          "b7-m3",
          "b8-m1",
          "b8-m2",
          "b8-m3",
          "b8-m4",
          "b8-m5",
        ],
        "moreMayRemain": true,
        "system": "s-10-5:5-5:1",
      }
    `);
  }, 30_000);

  it('pins one scan sequence and the estimates a detailed survey gives', () => {
    const found = scannable(state);
    if (found === undefined) throw new Error('no scannable body');
    const { system, body, board } = found;
    const surveyed = recordSurvey(state, 'a', system.system.id, body.id, 2, 1);
    const readings = [
      { n: 0, x: 0, y: 0, band: 'metals' as const },
      { n: 1, x: 5, y: 3, band: 'volatiles' as const },
      { n: 2, x: 5, y: 3, band: 'volatiles' as const },
      { n: 3, x: 11, y: 7, band: 'metals' as const },
    ].map((scan) => scanReading(surveyed, 'a', system, body, board, scan));
    const known = viewOf(surveyed).systems[0]?.bodies.find((b) => b.id === body.id);
    expect({
      body: body.id,
      readings,
      estimates: known?.detailed?.deposits.map((d) => `${d.material} ${d.estimate.text}`),
    }).toMatchInlineSnapshot(`
      {
        "body": "b1",
        "estimates": [
          "regolith roughly 1,500–4,700 kg",
          "iron-ore roughly 4,600–15,000 kg",
          "bauxite roughly 3,400–11,000 kg",
          "regolith roughly 2,400–7,500 kg",
          "iron-ore roughly 6,500–20,000 kg",
          "silica-sand roughly 13,000–41,000 kg",
          "regolith roughly 6,200–19,000 kg",
          "iron-ore roughly 11,000–35,000 kg",
          "regolith roughly 1,400–4,500 kg",
          "iron-ore roughly 2,800–8,600 kg",
          "silica-sand roughly 1,900–5,900 kg",
          "regolith roughly 1,600–5,100 kg",
        ],
        "readings": [
          2.1,
          13.3,
          0,
          0,
        ],
      }
    `);
  }, 30_000);
});

describe('views at every survey level (0100 S1)', () => {
  it('show exactly what each level reveals, nothing of unfound bodies, to their Commander only', () => {
    const galaxy = departmentsGalaxy('survey-privacy', ['a', 'b']);
    const system = arrival(galaxy);
    // One sweep finds moons, belts and some small bodies; others stay unfound.
    const base = sweepSystem(galaxy, 'a', system, STAND_IN_LOCATION, 1).state;
    const hidden = new Set(
      system.bodies.flatMap((body) =>
        (scanBoard(base, system, body)?.sources ?? [])
          .filter((s) => s.kind !== 'vein')
          .map((s) => s.id),
      ),
    );
    const problems: string[] = [];
    const swept = new Set(viewOf(base).systems[0]?.bodies.map((b) => b.id));
    expect(swept.size).toBeLessThan(system.bodies.length);
    for (const body of system.bodies.filter((b) => swept.has(b.id))) {
      // A found moon's planet is found too (AR-0145): its parent ID never points at nothing.
      if (body.parentId !== null && !swept.has(body.parentId)) {
        problems.push(`${body.id}: found without its planet`);
      }
      let state = base;
      for (const level of [0, 1, 2, 3] as const) {
        if (level > 0) state = recordSurvey(state, 'a', system.system.id, body.id, level, 1);
        const part = viewOf(state);
        const json = JSON.stringify(part);
        const known = part.systems[0]?.bodies.find((b) => b.id === body.id);
        const where = `${body.id} at level ${String(level)}`;
        if (known === undefined) {
          problems.push(`${where}: missing`);
          continue;
        }
        if ((known.orbital !== null) !== level >= 1) problems.push(`${where}: orbital facts`);
        if ((known.detailed !== null) !== level >= 2) problems.push(`${where}: detailed facts`);
        if ((known.ground !== null) !== level >= 3) problems.push(`${where}: ground facts`);
        if (level < 2 && known.scan !== null) problems.push(`${where}: a scan board`);
        // Bodies the Commander hasn't found never appear, by ID or designation.
        const shown = new Set(part.systems.flatMap((s) => s.bodies.map((b) => b.id)));
        for (const other of system.bodies) {
          if (shown.has(other.id)) continue;
          const designation = system.designations.bodies.get(other.id) as string;
          if (json.includes(`"${other.id}"`) || json.includes(`"${designation}"`)) {
            problems.push(`${where}: shows unfound ${other.id}`);
          }
        }
        for (const id of hidden) {
          if (json.includes(`"${id}"`)) problems.push(`${where}: shows hidden source ${id}`);
        }
        // Another Commander sees none of it.
        const other = viewOf(state, 'b').systems[0]?.bodies.find((b) => b.id === body.id);
        if (other !== undefined && other.level !== 0) problems.push(`${where}: b sees a level`);
        if (other !== undefined && other.orbital !== null) problems.push(`${where}: b sees facts`);
      }
    }
    expect(problems).toEqual([]);
  }, 60_000);
});

describe('catch-up across long gaps (0002)', () => {
  it('resolves a sweep and surveys left for weeks the same as when watched hour by hour', () => {
    let state = departmentsGalaxy('survey-catch-up', ['a']);
    const system = arrival(state);
    const [first, second] = system.bodies.filter(
      (b) => b.parentId === null && b.type !== 'asteroid-belt',
    );
    if (first === undefined || second === undefined) throw new Error('too few planets');
    // Setup: the vessel orbits the planet it surveys in detail (AR-0148).
    state = withVessel(state, 'a', { systemId: system.system.id, bodyId: second.id });
    for (const command of [
      { type: 'start-task', kind: 'system-sweep', params: {} },
      { type: 'start-task', kind: 'orbital-scan', params: { bodyId: first.id } },
      { type: 'start-task', kind: 'detailed-survey', params: { bodyId: second.id } },
    ]) {
      state = must(world, state, command, T0).state;
    }
    const end = T0 + 21 * MS_PER_DAY;
    const leap = advance(world, state, end);
    let watched = state;
    for (let now = T0 + MS_PER_HOUR; now <= end; now += MS_PER_HOUR) {
      watched = advance(world, watched, now).state;
    }
    expect(leap.state.knowledge).toEqual(watched.knowledge);
    expect(leap.state.changes).toEqual(watched.changes);

    const done = leap.events.filter((e) => e.kind === 'task-completed');
    expect(done.map((e) => (e.data as { kind: string }).kind).sort()).toEqual([
      'detailed-survey',
      'orbital-scan',
      'system-sweep',
    ]);
    const times = done.map((e) => e.at);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    const systemKnowledge = knowledgeOf(leap.state, 'a').systems[system.system.id];
    expect(systemKnowledge?.sweeps).toBe(1);
    expect(viewOf(leap.state).systems[0]?.bodies.find((b) => b.id === second.id)?.level).toBe(2);
    // Nothing is left to resolve: another week changes nothing.
    expect(advance(world, leap.state, end + 7 * MS_PER_DAY).events).toEqual([]);
  }, 60_000);
});

describe('the scan puzzle is solvable (0061, 0100 S4)', () => {
  /** Core-samples each covered vein's core through the real tasks, after a detailed survey only. */
  function strikeEveryCore(seed: string): string[] {
    let state = departmentsGalaxy(seed, ['a']);
    const found = scannable(state);
    if (found === undefined) return [`${seed}: no scannable body`];
    const { system, body, board } = found;
    const problems: string[] = [];
    // Setup: the body is found (a moon with its planet), as a System Sweep would find it.
    state = recordFound(state, 'a', system.system.id, [
      body.id,
      ...(body.parentId === null ? [] : [body.parentId]),
    ]);
    // The vessel orbits it (AR-0148).
    state = withVessel(state, 'a', { systemId: system.system.id, bodyId: body.id });
    let now = T0;
    state = must(
      world,
      state,
      { type: 'start-task', kind: 'detailed-survey', params: { bodyId: body.id } },
      now,
    ).state;
    now += MS_PER_DAY;
    const veins = board.sources.filter((s) => s.kind === 'vein');
    if (veins.length !== board.veins.length) problems.push(`${seed}: veins and sources differ`);
    const budget = budgetPerSurvey(board.veins.length);
    for (const vein of veins) {
      state = must(
        world,
        state,
        {
          type: 'start-task',
          kind: 'core-sample',
          params: { bodyId: body.id, x: vein.core.x, y: vein.core.y },
        },
        now,
      ).state;
      now += 6 * MS_PER_HOUR;
    }
    state = advance(world, state, now).state;
    const struck = struckDeposits(state, 'a', system, body, board as ScanBoard);
    for (const vein of veins) {
      const hit = struck.find((d) => d.id === vein.id);
      if (hit === undefined) problems.push(`${seed}: ${vein.id} not struck on its core`);
      else if (hit.amount !== Math.round(vein.amount ?? -1))
        problems.push(`${seed}: ${vein.id} amount differs`);
    }
    const left = scanBudget(state, 'a', system, body, board, STAND_IN_LOCATION);
    if (left.budget !== budget) problems.push(`${seed}: budget ${String(left.budget)}`);
    // A scan on each core still fits beside the samples.
    if (left.remaining < veins.length) problems.push(`${seed}: no room to scan every core`);
    return problems;
  }

  it('strikes every covered deposit with the budget one detailed survey grants', () => {
    const problems = ['survey-solve-1', 'survey-solve-2', 'survey-solve-3'].flatMap(
      strikeEveryCore,
    );
    expect(problems).toEqual([]);
  }, 120_000);
});
