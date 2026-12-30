// Departments and their starting part (AR-0101; 0045, 0055, 0097 D1).

import { describe, expect, it } from 'vitest';
import { addCommander, placeCommanders } from '../commanders/index.js';
import {
  createGalaxyState,
  GALAXY_DOCUMENT,
  GalaxyStateSchema,
  type GalaxyState,
} from '../galaxy/index.js';
import { CURRENT_GENERATOR_VERSION } from '../generators/index.js';
import { createRng } from '../rng/index.js';
import { gameRules } from '../rules/index.js';
import { rootSeed } from '../seed/index.js';
import { migrate } from '../storage/index.js';
import { withoutKey } from '../testing/without-key.js';
import { MS_PER_DAY } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { viewFor } from '../views/index.js';
import {
  DEPARTMENT_IDS,
  DEPARTMENT_NAMES,
  departmentsOf,
  gameYearsBetween,
  HEAD_DEPARTURE_TIMER,
  STARTING_DEPARTMENT_IDS,
  startingCrew,
  traitView,
  type CommanderDepartments,
} from './index.js';

const T0 = 1_767_225_600_000;
const CREW = 90;

const galaxy = (text = 'departments'): GalaxyState =>
  createGalaxyState(rootSeed(text), CURRENT_GENERATOR_VERSION, T0);

function placed(text: string, ids: readonly string[] = ['a']): GalaxyState {
  return placeCommanders(galaxy(text), ids, T0);
}

function own(state: GalaxyState, id = 'a'): CommanderDepartments {
  const departments = departmentsOf(state, id);
  if (departments === undefined) throw new Error(`${id} has no departments`);
  return departments;
}

const crewTotal = (departments: CommanderDepartments): number =>
  Object.values(departments).reduce((sum, d) => sum + d.crew, 0);

describe('the department list (AR-0101)', () => {
  it('has every department, nine of them starting ones, under glossary names', () => {
    expect(DEPARTMENT_IDS).toHaveLength(12);
    expect(STARTING_DEPARTMENT_IDS).toHaveLength(9);
    expect(DEPARTMENT_IDS.filter((id) => !STARTING_DEPARTMENT_IDS.includes(id as never))).toEqual([
      'farming',
      'logistics',
      'genetics',
    ]);
    expect(Object.values(DEPARTMENT_NAMES)).toEqual([
      'Engineering',
      'Science',
      'Medical',
      'Telemetry',
      'Admin',
      'Communications',
      'Mining and Refining',
      'Tactical',
      'Hunting',
      'Farming',
      'Logistics',
      'Genetics',
    ]);
  });

  it('splits the 90 crew by default across the nine starting departments (Q118)', () => {
    const defaults = tuning.departments.startingCrew.value;
    expect(Object.keys(defaults).sort()).toEqual([...STARTING_DEPARTMENT_IDS].sort());
    expect(Object.values(defaults).reduce((sum, n) => sum + n, 0)).toBe(CREW);
    expect(tuning.departments.startingCrew.source).toEqual({ question: 'Q118' });
  });
});

describe('the departments starting part (AR-0101)', () => {
  it('gives a new Commander nine unlocked departments, 90 crew and a head each', () => {
    const state = placed('new-commander');
    const departments = own(state);
    for (const id of STARTING_DEPARTMENT_IDS) {
      const department = departments[id];
      expect(department.unlocked).toBe(true);
      expect(department.level).toBe(1);
      expect(department.crew).toBeGreaterThan(0);
      expect(department.head?.appointedAt).toBe(T0);
    }
    expect(crewTotal(departments)).toBe(CREW);
    const heads = STARTING_DEPARTMENT_IDS.map((id) => departments[id].head?.id);
    expect(new Set(heads).size).toBe(9);
    expect(GalaxyStateSchema.safeParse(state).success).toBe(true);
  });

  it('registers Farming, Logistics and Genetics locked, with no crew or head', () => {
    const departments = own(placed('locked'));
    for (const id of ['farming', 'logistics', 'genetics'] as const) {
      expect(departments[id]).toEqual({
        unlocked: false,
        level: 1,
        crew: 0,
        head: null,
        candidates: [],
      });
    }
  });

  it('starts heads within the tuned age range', () => {
    const [youngest, oldest] = tuning.departments.headStartingAge.value;
    for (const text of ['ages-1', 'ages-2', 'ages-3']) {
      const departments = own(placed(text));
      for (const id of STARTING_DEPARTMENT_IDS) {
        const head = departments[id].head;
        if (head === null) throw new Error('no head');
        const age = gameYearsBetween(head.bornAt, T0);
        expect(age).toBeGreaterThanOrEqual(youngest);
        expect(age).toBeLessThanOrEqual(oldest);
      }
    }
  });

  it('varies the split slightly by seed, keeping each department near its default', () => {
    const defaults = tuning.departments.startingCrew.value;
    const variation = tuning.departments.startingCrewVariation.value;
    const splits = new Set<string>();
    for (let n = 0; n < 12; n++) {
      const crew = startingCrew(createRng(rootSeed(`split-${n}`)));
      for (const id of STARTING_DEPARTMENT_IDS) {
        expect(Math.abs((crew[id] as number) - defaults[id])).toBeLessThanOrEqual(variation);
      }
      expect(Object.values(crew).reduce((sum, c) => sum + c, 0)).toBe(CREW);
      splits.add(JSON.stringify(crew));
    }
    expect(splits.size).toBeGreaterThan(1);
  });

  it('gives each Commander their own split, the same every time for the same seed', () => {
    const state = placed('two', ['a', 'b']);
    const again = placed('two', ['a', 'b']);
    expect(own(again, 'a')).toEqual(own(state, 'a'));
    const crewOf = (d: CommanderDepartments) => STARTING_DEPARTMENT_IDS.map((id) => d[id].crew);
    expect(crewOf(own(state, 'a'))).not.toEqual(crewOf(own(state, 'b')));
  });

  it('is pinned for a known seed (seed regression)', () => {
    const crew = STARTING_DEPARTMENT_IDS.map((id) => own(placed('regression'))[id].crew);
    expect(crew).toMatchInlineSnapshot(`
      [
        13,
        12,
        9,
        8,
        9,
        6,
        15,
        9,
        9,
      ]
    `);
  });

  it('comes with Begin Expedition too', () => {
    const result = addCommander(galaxy('begin'), { accountId: null, start: null, now: T0 });
    if (!result.ok) throw new Error(result.rejection.message);
    expect(crewTotal(own(result.state, result.commanderId))).toBe(CREW);
  });
});

describe('the departments view part (AR-0101)', () => {
  it('shows every department in order, with crew, levels and heads’ ages', () => {
    const state = placed('view');
    const later = T0 + 3 * MS_PER_DAY; // three game years on
    const result = viewFor(state, 'a', later, gameRules({ dev: false }).views);
    if (!result.ok) throw new Error(result.error.message);
    const part = result.view.parts['departments'] as {
      departments: { id: string; name: string; head: { id: string; age: number } | null }[];
      crewTotal: number;
    };
    expect(part.departments.map((d) => d.id)).toEqual([...DEPARTMENT_IDS]);
    expect(part.departments[6]?.name).toBe('Mining and Refining');
    expect(part.crewTotal).toBe(CREW);
    const head = own(state).engineering.head;
    if (head === null) throw new Error('no head');
    expect(part.departments[0]?.head).toEqual({
      id: head.id,
      age: gameYearsBetween(head.bornAt, later),
      appointedAt: T0,
      trait: traitView(head.trait),
    });
    expect(part.departments[0]?.head?.age).toBe(gameYearsBetween(head.bornAt, T0) + 3);
    expect(part.departments[9]?.head).toBeNull();
  });
});

describe('galaxy document version 7 (AR-0101)', () => {
  it('gives each existing Commander the departments a new one would get', () => {
    const current = placed('migrate', ['a', 'b']);
    // Before version 7 there were no heads, and so no departure timers (version 9).
    const v6 = {
      ...withoutKey(current, 'departments'),
      schemaVersion: 6,
      sequence: current.sequence - 36,
      timers: current.timers.filter((t) => t.kind !== HEAD_DEPARTURE_TIMER),
    };
    const migrated = migrate(GALAXY_DOCUMENT, v6);
    if (!migrated.ok) throw new Error(migrated.error.message);
    expect(migrated.fromVersion).toBe(6);
    expect(migrated.value.sequence).toBe(current.sequence);
    // Heads get new IDs, and traits are seeded from a head's ID: compare the rest.
    const withoutHeadIds = (d: CommanderDepartments) =>
      Object.values(d).map((department) => ({
        ...department,
        head: department.head && { ...department.head, id: 'head', trait: 'trait' },
      }));
    for (const id of ['a', 'b']) {
      expect(withoutHeadIds(own(migrated.value, id))).toEqual(withoutHeadIds(own(current, id)));
    }
  });
});
