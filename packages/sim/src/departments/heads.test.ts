// Department Heads (AR-0106; 0055 46c, 0097 D3): traits, aging, retirement and death, vacancies
// with three candidates and a Deputy, choosing a head, the bio, and the version 9 migration.

import { describe, expect, it } from 'vitest';
import { GALAXY_DOCUMENT, type GalaxyState } from '../galaxy/index.js';
import { createRng } from '../rng/index.js';
import { gameRules } from '../rules/index.js';
import { rootSeed } from '../seed/index.js';
import { migrate } from '../storage/index.js';
import { compareCatchUp } from '../testing/catch-up.js';
import {
  advance,
  departmentsGalaxy,
  neutralMorale,
  must,
  send,
  standInTask,
  standInWorld,
  T0,
} from '../testing/departments-kit.js';
import { renderTemplate, TEMPLATES, textSeed, textSlot } from '../text/index.js';
import { MS_PER_DAY, toRealMs, gameDays } from '../time/index.js';
import { timerEndsAt } from '../timers/schema.js';
import { tuning } from '../tuning/index.js';
import { viewFor } from '../views/index.js';
import {
  deathOdds,
  DEPARTMENT_IDS,
  departmentsOf,
  gameYearsBetween,
  HEAD_CANDIDATE_COUNT,
  HEAD_DEPARTURE_TIMER,
  HEAD_TRAIT_IDS,
  HEAD_TRAITS,
  headBio,
  headBioFacts,
  headEffects,
  headFactor,
  retirementOdds,
  rollDeparture,
  STARTING_DEPARTMENT_IDS,
  tasksOf,
  type CommanderDepartments,
  type DepartmentId,
} from './index.js';

const world = standInWorld();
const d = tuning.departments;
const YEAR = MS_PER_DAY; // one game year is one real day (0013)

const own = (state: GalaxyState, id = 'a'): CommanderDepartments => {
  const departments = departmentsOf(state, id);
  if (departments === undefined) throw new Error(`${id} has no departments`);
  return departments;
};
const departures = (state: GalaxyState, id = 'a') =>
  state.timers.filter((t) => t.kind === HEAD_DEPARTURE_TIMER && t.owner === id);
/** The value, or a failed test if it's missing. */
function defined<T>(value: T | null | undefined, what = 'value'): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`);
  return value;
}
const seeded = (text: string, ids: readonly string[] = ['a']) =>
  departmentsGalaxy(text, ids, { seededHeads: true });

/** Advances to the first head's departure; returns the state and which department lost them. */
function firstVacancy(text: string): { state: GalaxyState; department: DepartmentId; at: number } {
  const state = seeded(text);
  const first = departures(state)[0];
  if (first === undefined) throw new Error('no departures');
  const at = timerEndsAt(first);
  const advanced = advance(world, state, at).state;
  const department = (first.payload as { department: DepartmentId }).department;
  return { state: advanced, department, at };
}

describe('head traits (AR-0106)', () => {
  it('give each trait one benefit and one drawback, on different axes', () => {
    expect(Object.keys(HEAD_TRAITS).sort()).toEqual([...HEAD_TRAIT_IDS].sort());
    const pairs = new Set<string>();
    for (const id of HEAD_TRAIT_IDS) {
      const trait = HEAD_TRAITS[id];
      expect(trait.benefit).not.toBe(trait.drawback);
      pairs.add(`${trait.benefit}/${trait.drawback}`);
      const effects = headEffects(id);
      const s = d.headTraitStrength.value;
      const good = { speed: 1 - s, quality: 1 + s, risk: 1 - s };
      const bad = { speed: 1 + s, quality: 1 - s, risk: 1 + s };
      expect(effects[trait.benefit]).toBeCloseTo(good[trait.benefit], 10);
      expect(effects[trait.drawback]).toBeCloseTo(bad[trait.drawback], 10);
      const neutral = (['speed', 'quality', 'risk'] as const).filter(
        (axis) => axis !== trait.benefit && axis !== trait.drawback,
      );
      for (const axis of neutral) expect(effects[axis]).toBe(1);
    }
    expect(pairs.size).toBe(HEAD_TRAIT_IDS.length); // no two traits are the same trade
  });

  it('give a Deputy no benefit and no drawback (0097 D3)', () => {
    expect(headEffects(null)).toEqual({ speed: 1, quality: 1, risk: 1 });
    const deputy = { unlocked: true, level: 1, crew: 10, head: null, candidates: [] };
    expect(headFactor(deputy)).toBe(1);
  });

  it('set the head factor of a task duration from the trait, within its bounds', () => {
    const [low, high] = d.headFactorBounds.value;
    for (const trait of HEAD_TRAIT_IDS) {
      const head = { id: 'head-1', trait, bornAt: T0, introducedAt: T0, appointedAt: T0 };
      const factor = headFactor({ unlocked: true, level: 1, crew: 10, head, candidates: [] });
      expect(factor).toBe(headEffects(trait).speed);
      expect(factor).toBeGreaterThanOrEqual(low);
      expect(factor).toBeLessThanOrEqual(high);
    }
    // A Driven head leads a faster task than a Deputy would.
    const state = neutralMorale(departmentsGalaxy('driven'));
    const science = own(state).science;
    const driven = {
      ...state,
      departments: {
        a: {
          ...own(state),
          science: { ...science, head: { ...defined(science.head), trait: 'driven' as const } },
        },
      },
    };
    const started = must(world, driven, { type: 'start-task', kind: 'survey' }, T0);
    const task = tasksOf(started.state, 'a').running[0];
    expect(task?.breakdown.head).toBeCloseTo(1 - d.headTraitStrength.value, 10);
    expect(task?.endsAt).toBe(
      T0 + Math.round(toRealMs(gameDays(10)) * (1 - d.headTraitStrength.value)),
    );
  });
});

describe('starting heads (AR-0106)', () => {
  it('each get a seeded trait and one scheduled departure', () => {
    const state = seeded('starting-heads');
    const heads = STARTING_DEPARTMENT_IDS.map((id) => own(state)[id].head);
    for (const head of heads) {
      expect(head).not.toBeNull();
      expect(HEAD_TRAIT_IDS).toContain(head?.trait);
      expect(head?.introducedAt).toBe(T0);
    }
    const timers = departures(state);
    expect(timers.map((t) => (t.payload as { headId: string }).headId).sort()).toEqual(
      heads.map((h) => h?.id).sort(),
    );
    for (const timer of timers) expect(timer.startedAt).toBe(T0);
    // Seeded: the same galaxy gives the same traits and departures.
    expect(seeded('starting-heads')).toEqual(state);
    expect(new Set(heads.map((h) => h?.trait)).size).toBeGreaterThan(1);
  });
});

describe('aging, retirement and death (AR-0106)', () => {
  it('make leaving likelier with age: death odds rise, retirement starts late and is certain by the end', () => {
    const { fromAge, byAge } = d.headRetirement.value;
    for (let age = 20; age < 100; age++) {
      expect(deathOdds(age + 1)).toBeGreaterThanOrEqual(deathOdds(age));
      expect(retirementOdds(age + 1)).toBeGreaterThanOrEqual(retirementOdds(age));
    }
    expect(retirementOdds(fromAge - 1)).toBe(0);
    expect(retirementOdds(fromAge)).toBeGreaterThan(0);
    expect(retirementOdds(byAge)).toBe(1);
  });

  it('roll every departure before the retirement age, and older heads leave sooner', () => {
    const { byAge } = d.headRetirement.value;
    const meanYears = (age: number) => {
      let total = 0;
      for (let i = 0; i < 400; i++) {
        const rng = createRng(rootSeed(`departure-${age}-${i}`));
        const departure = rollDeparture(rng, T0 - age * YEAR, T0);
        const years = (departure.at - T0) / YEAR;
        expect(years).toBeGreaterThanOrEqual(0);
        expect(age + years).toBeLessThan(Math.max(byAge, age) + 1);
        total += years;
      }
      return total / 400;
    };
    const young = meanYears(30);
    const middle = meanYears(50);
    const old = meanYears(68);
    expect(young).toBeGreaterThan(middle);
    expect(middle).toBeGreaterThan(old);
    expect(meanYears(90)).toBeLessThan(1); // past the retirement age: gone within the year
  });

  it('show heads aging a game year per real day', () => {
    const state = departmentsGalaxy('aging');
    const head = defined(own(state).engineering.head);
    const at = (days: number) => {
      const view = viewFor(state, 'a', T0 + days * MS_PER_DAY, gameRules({ dev: false }).views);
      if (!view.ok) throw new Error(view.error.message);
      const part = view.view.parts['departments'] as { departments: { head: { age: number } }[] };
      return part.departments[0]?.head.age;
    };
    expect(at(0)).toBe(gameYearsBetween(head.bornAt, T0));
    expect(at(10)).toBe(gameYearsBetween(head.bornAt, T0) + 10);
  });

  it('leave every starting department to a Deputy with three candidates within weeks, the same in one advance or many', () => {
    const target = T0 + 45 * MS_PER_DAY; // a 35-year-old head retires by 75
    const { runs, differences } = compareCatchUp(
      {
        name: 'heads over 45 days',
        start: seeded('heads-over-time', ['a', 'b']),
        commands: world.commands,
        timerKinds: world.timerKinds,
        script: [],
        target,
      },
      [
        { kind: 'single' },
        { kind: 'every', ms: MS_PER_DAY },
        { kind: 'random', seed: 'heads', minMs: 60_000, maxMs: 6 * 60 * 60_000 },
      ],
    );
    expect(differences).toEqual([]);
    const run = defined(runs[0]);
    for (const id of ['a', 'b']) {
      for (const department of STARTING_DEPARTMENT_IDS) {
        const now = own(run.state, id)[department];
        expect(now.head, `${id} ${department}`).toBeNull();
        expect(now.candidates).toHaveLength(HEAD_CANDIDATE_COUNT);
        expect(new Set(now.candidates.map((c) => c.trait)).size).toBe(HEAD_CANDIDATE_COUNT);
        const [youngest, oldest] = d.headCandidateAge.value;
        for (const candidate of now.candidates) {
          const age = gameYearsBetween(candidate.bornAt, candidate.introducedAt);
          expect(age).toBeGreaterThanOrEqual(youngest);
          expect(age).toBeLessThanOrEqual(oldest);
        }
      }
      expect(departures(run.state, id)).toEqual([]); // a Deputy never leaves
    }
    const lost = run.events.filter((e) => e.kind === 'head-retired' || e.kind === 'head-died');
    expect(lost).toHaveLength(18);
    for (const event of lost) {
      expect(event.data).toMatchObject({
        department: expect.any(String),
        headId: expect.stringMatching(/^head-\d+$/),
        trait: expect.any(String),
        age: expect.any(Number),
        candidates: expect.any(Array),
      });
    }
    // The game never chooses for the Commander: no one was appointed.
    expect(run.events.some((e) => e.kind === 'head-appointed')).toBe(false);
  });

  it('keep a vacant department working, run by a Deputy at neutral speed', () => {
    const { state, department, at } = firstVacancy('deputy-works');
    expect(own(state)[department].head).toBeNull();
    const drills = standInWorld([standInTask('drill', department)]);
    const started = must(drills, state, { type: 'start-task', kind: 'drill' }, at);
    expect(tasksOf(started.state, 'a').running[0]?.breakdown.head).toBe(1);
  });
});

describe('choosing a head (AR-0106)', () => {
  it('appoints the chosen candidate, clears the others and schedules their departure', () => {
    const { state, department, at } = firstVacancy('choose');
    const [, chosen] = own(state)[department].candidates;
    if (chosen === undefined) throw new Error('no candidates');
    const later = at + 60_000;
    const done = must(
      world,
      state,
      { type: 'choose-head', department, candidateId: chosen.id },
      later,
    );
    const now = own(done.state)[department];
    expect(now.head).toEqual({ ...chosen, appointedAt: later });
    expect(now.candidates).toEqual([]);
    expect(done.events.at(-1)).toMatchObject({
      kind: 'head-appointed',
      data: { department, headId: chosen.id, trait: chosen.trait },
    });
    const timer = departures(done.state).find(
      (t) => (t.payload as { headId: string }).headId === chosen.id,
    );
    expect(timer).toBeDefined();
    // They too leave in time, and the department is offered new candidates.
    const after = advance(world, done.state, timerEndsAt(defined(timer)));
    expect(own(after.state)[department].head).toBeNull();
    expect(own(after.state)[department].candidates).toHaveLength(HEAD_CANDIDATE_COUNT);
  });

  it('refuses a department that has a head, and an unknown candidate', () => {
    const { state, department, at } = firstVacancy('refuse');
    const other = defined(
      DEPARTMENT_IDS.find((id) => id !== department && own(state)[id].head !== null),
    );
    const busy = send(
      world,
      state,
      { type: 'choose-head', department: other, candidateId: 'head-1' },
      at,
    );
    expect(busy.ok || busy.rejection).toMatchObject({ code: 'CONFLICT' });
    const unknown = send(
      world,
      state,
      { type: 'choose-head', department, candidateId: 'head-99999' },
      at,
    );
    expect(unknown.ok || unknown.rejection).toMatchObject({ code: 'NOT_FOUND' });
  });

  it('shows the candidates in the view while a Deputy runs the department', () => {
    const { state, department, at } = firstVacancy('view-candidates');
    const view = viewFor(state, 'a', at, gameRules({ dev: false }).views);
    if (!view.ok) throw new Error(view.error.message);
    const part = view.view.parts['departments'] as {
      departments: {
        id: string;
        head: unknown;
        candidates: { id: string; trait: { name: string } }[];
      }[];
    };
    const shown = part.departments.find((x) => x.id === department);
    expect(shown?.head).toBeNull();
    expect(shown?.candidates.map((c) => c.id)).toEqual(
      own(state)[department].candidates.map((c) => c.id),
    );
    expect(shown?.candidates[0]?.trait.name).toBeTruthy();
  });
});

describe('the head bio (AR-0106)', () => {
  it('builds facts for a founding head and for a crew candidate, and renders them', () => {
    const { state, department } = firstVacancy('bio');
    const founding = defined(
      STARTING_DEPARTMENT_IDS.map((id) => own(state)[id].head).find((h) => h !== null),
    );
    const candidate = defined(own(state)[department].candidates[0]);
    const foundingFacts = headBioFacts(state, founding.id);
    const candidateFacts = headBioFacts(state, candidate.id);
    expect(foundingFacts?.founding).toBe(true);
    expect(candidateFacts?.founding).toBe(false);
    expect(candidateFacts?.traitName).toBe(HEAD_TRAITS[candidate.trait].name);
    expect(headBioFacts(state, 'head-99999')).toBeUndefined();
    for (const [id, facts] of [
      [founding.id, foundingFacts],
      [candidate.id, candidateFacts],
    ] as const) {
      expect(headBio.facts.safeParse(facts).success).toBe(true);
      const text = renderTemplate(
        headBio,
        defined(facts),
        textSeed(state.seed, textSlot('head-bio', id)),
        4,
        TEMPLATES,
      );
      expect(text).toContain(`${defined(facts).age}`);
      expect(text.toLowerCase()).toContain(defined(facts).traitName.toLowerCase());
    }
  });
});

describe('galaxy document version 9 (AR-0106)', () => {
  it('gives existing heads the traits and departures a new Commander would get', () => {
    const current = seeded('migrate-heads', ['a', 'b']);
    const strip = (departments: CommanderDepartments) =>
      Object.fromEntries(
        Object.entries(departments).map(([id, { unlocked, level, crew, head }]) => [
          id,
          {
            unlocked,
            level,
            crew,
            head: head && { id: head.id, bornAt: head.bornAt, appointedAt: head.appointedAt },
          },
        ]),
      );
    const v8 = {
      ...current,
      schemaVersion: 8,
      sequence: current.sequence - 18,
      timers: current.timers.filter((t) => t.kind !== HEAD_DEPARTURE_TIMER),
      departments: { a: strip(own(current, 'a')), b: strip(own(current, 'b')) },
    };
    const migrated = migrate(GALAXY_DOCUMENT, v8);
    if (!migrated.ok) throw new Error(migrated.error.message);
    expect(migrated.fromVersion).toBe(8);
    expect(migrated.value.sequence).toBe(current.sequence);
    expect(migrated.value.departments).toEqual(current.departments);
    const shape = (state: GalaxyState) =>
      state.timers
        .map(({ kind, owner, startedAt, duration, payload }) => ({
          kind,
          owner,
          endsAt: startedAt + duration,
          payload,
        }))
        .sort((x, y) => x.endsAt - y.endsAt || String(x.owner).localeCompare(String(y.owner)));
    expect(shape(migrated.value)).toEqual(shape(current));
  });
});

describe('head tuning', () => {
  it('keeps every head number tagged Q118', () => {
    for (const entry of [
      d.headCandidateAge,
      d.headTraitStrength,
      d.headDeathOdds,
      d.headRetirement,
    ]) {
      expect(entry.source).toEqual({ question: 'Q118' });
    }
    // The speed effect always fits inside the head factor's bounds.
    const [low, high] = d.headFactorBounds.value;
    expect(1 - d.headTraitStrength.value).toBeGreaterThanOrEqual(low);
    expect(1 + d.headTraitStrength.value).toBeLessThanOrEqual(high);
  });
});
