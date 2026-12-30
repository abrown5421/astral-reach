// The milestone engine (AR-0112): awards in order, several at once, Survey at Landfall, never lost,
// and the same awards in one advance as in many.

import { beforeEach, describe, expect, it } from 'vitest';
import { PLACEHOLDER_LEVEL_HOOKS } from '../departments/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { gameRules } from '../rules/index.js';
import { compareCatchUp } from '../testing/catch-up.js';
import {
  advance,
  departmentsGalaxy,
  must,
  standInWorld,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { MS_PER_DAY, MS_PER_HOUR } from '../time/index.js';
import {
  currentMilestone,
  MEASURE_PROVIDERS,
  MILESTONE_AWARDED_EVENT,
  milestonesOf,
  withMilestoneCommandChecks,
  withMilestoneTimerChecks,
  withProviders,
  type FlagMeasure,
  type HoldingFact,
  type MeasureProviders,
} from './index.js';

/** A world whose commands and timers check milestones with these providers. */
function milestoneWorld(providers: MeasureProviders): DepartmentsWorld {
  const world = standInWorld(undefined, PLACEHOLDER_LEVEL_HOOKS);
  return {
    ...world,
    commands: withMilestoneCommandChecks(world.commands, providers),
    timerKinds: withMilestoneTimerChecks(world.timerKinds, providers),
  };
}

/** Facts a test switches on and off: the stand-in providers read them (the state can't hold them). */
type Facts = {
  readonly flags?: Partial<Record<FlagMeasure, boolean>>;
  readonly population?: number;
  readonly holdings?: number;
};
let facts: Record<string, Facts> = {};
const factsOf = (_state: GalaxyState, commanderId: string): Facts => facts[commanderId] ?? {};
const withFacts = (state: GalaxyState, commanderId: string, next: Facts): GalaxyState => {
  facts = { ...facts, [commanderId]: next };
  return state;
};

const FLAGS: readonly FlagMeasure[] = [
  'arrivalSystemMapped',
  'homeWorldFounded',
  'firstWaveAwake',
  'firstHarvest',
];
const FACT_PROVIDERS = withProviders(MEASURE_PROVIDERS, {
  population: [(state, id) => factsOf(state, id).population ?? 0],
  holdings: [
    (state, id): HoldingFact[] =>
      Array.from({ length: factsOf(state, id).holdings ?? 0 }, (_, i) => ({
        id: `holding-${i}`,
        systemId: 'home',
        sectorId: 'home',
        distanceFromCapitalLy: 0,
      })),
  ],
  flags: Object.fromEntries(
    FLAGS.map((flag) => [
      flag,
      [(state: GalaxyState, id: string) => factsOf(state, id).flags?.[flag] === true],
    ]),
  ),
});

const awardedNumbers = (state: GalaxyState, id = 'a') =>
  milestonesOf(state, id).awarded.map((m) => m.number);

/** Applies a no-op command (an empty transfer would be refused; reorder an empty queue). */
const poke = (world: DepartmentsWorld, state: GalaxyState, now: number) =>
  must(world, state, { type: 'reorder-queue', department: 'science', taskIds: [] }, now);

describe('the milestone engine (AR-0112)', () => {
  const world = milestoneWorld(FACT_PROVIDERS);
  beforeEach(() => {
    facts = {};
  });

  it('awards Expedition when a Commander joins', () => {
    const state = departmentsGalaxy();
    expect(milestonesOf(state, 'a').awarded).toEqual([{ number: 1, at: T0 }]);
    expect(currentMilestone(state, 'a')).toBe(1);
  });

  it('awards several milestones at once, in order, each with an event', () => {
    const state = withFacts(departmentsGalaxy(), 'a', {
      flags: {
        arrivalSystemMapped: true,
        homeWorldFounded: true,
        firstWaveAwake: true,
        firstHarvest: true,
      },
      population: 500,
    });
    const at = T0 + MS_PER_HOUR;
    const done = poke(world, state, at);
    expect(milestonesOf(done.state, 'a').awarded).toEqual([
      { number: 1, at: T0 },
      { number: 2, at },
      { number: 3, at },
      { number: 4, at },
      { number: 5, at },
    ]);
    const awards = done.events.filter((e) => e.kind === MILESTONE_AWARDED_EVENT);
    expect(awards.map((e) => [e.data, e.commanderId, e.at])).toEqual([
      [{ number: 2, id: 'survey', name: 'Survey', stage: 'vessel' }, 'a', at],
      [{ number: 3, id: 'landfall', name: 'Landfall', stage: 'home-system' }, 'a', at],
      [{ number: 4, id: 'settlement', name: 'Settlement', stage: 'home-system' }, 'a', at],
      [{ number: 5, id: 'small-colony', name: 'Small Colony', stage: 'home-system' }, 'a', at],
    ]);
    // Milestone 6 needs a holding, and two of its three paths: not yet.
    expect(currentMilestone(done.state, 'a')).toBe(5);
  });

  it('lets criteria be met in any order, but awards strictly in order', () => {
    // The first harvest and the waking come before Landfall: Settlement waits for it.
    let state = withFacts(departmentsGalaxy(), 'a', {
      flags: { arrivalSystemMapped: true, firstWaveAwake: true, firstHarvest: true },
    });
    state = poke(world, state, T0 + MS_PER_HOUR).state;
    expect(awardedNumbers(state)).toEqual([1, 2]);
    state = withFacts(state, 'a', {
      flags: { ...factsOf(state, 'a').flags, homeWorldFounded: true },
    });
    state = poke(world, state, T0 + 2 * MS_PER_HOUR).state;
    expect(awardedNumbers(state)).toEqual([1, 2, 3, 4]);
  });

  it('awards Survey at Landfall to a Commander who founds before mapping the arrival system', () => {
    const state = withFacts(departmentsGalaxy(), 'a', { flags: { homeWorldFounded: true } });
    const done = poke(world, state, T0 + MS_PER_HOUR);
    expect(awardedNumbers(done.state)).toEqual([1, 2, 3]);
    expect(
      done.events
        .filter((e) => e.kind === MILESTONE_AWARDED_EVENT)
        .map((e) => (e.data as { number: number }).number),
    ).toEqual([2, 3]);
  });

  it('checks every Commander, not only the one who acted', () => {
    let state = departmentsGalaxy('two', ['a', 'b']);
    state = withFacts(state, 'b', { flags: { arrivalSystemMapped: true } });
    const done = poke(world, state, T0 + MS_PER_HOUR); // sent by a
    expect(awardedNumbers(done.state, 'a')).toEqual([1]);
    expect(awardedNumbers(done.state, 'b')).toEqual([1, 2]);
    expect(done.events.find((e) => e.kind === MILESTONE_AWARDED_EVENT)?.commanderId).toBe('b');
  });

  it('never takes a milestone back: not when holdings are lost, nor through neglect decay', () => {
    const everything = {
      flags: {
        arrivalSystemMapped: true,
        homeWorldFounded: true,
        firstWaveAwake: true,
        firstHarvest: true,
      },
      population: 500,
    };
    let state = withFacts(departmentsGalaxy(), 'a', everything);
    state = poke(world, state, T0 + MS_PER_HOUR).state;
    expect(currentMilestone(state, 'a')).toBe(5);
    // Everything that earned them is gone: no people beyond the crew, no home world, no harvest.
    state = withFacts(state, 'a', { population: 0, holdings: 0 });
    state = poke(world, state, T0 + 2 * MS_PER_HOUR).state;
    // And weeks pass with no visit: the neglect decay chain runs (AR-0097).
    const away = advance(world, state, T0 + 30 * MS_PER_DAY);
    const watch = (s: GalaxyState) => s.timers.some((t) => t.kind === 'neglect-decay');
    expect(watch(state)).toBe(true);
    expect(watch(away.state)).toBe(false); // it ran, and stopped with nothing left to lose
    expect(awardedNumbers(away.state)).toEqual([1, 2, 3, 4, 5]);
    expect(away.events.some((e) => e.kind === MILESTONE_AWARDED_EVENT)).toBe(false);
  });

  it('awards at the moment a timer makes the criteria true, the same in one advance as in many', () => {
    // Stand-in providers: the flags follow department levels, which rise when Engineering's raise
    // tasks complete (AR-0107), so the milestones are earned by timers while the Commander is away.
    const byLevel = withProviders(MEASURE_PROVIDERS, {
      population: [() => 401],
      flags: {
        arrivalSystemMapped: [(s, id) => (s.departments[id]?.science.level ?? 1) >= 2],
        homeWorldFounded: [(s, id) => (s.departments[id]?.medical.level ?? 1) >= 2],
        firstWaveAwake: [(s, id) => (s.departments[id]?.engineering.level ?? 1) >= 2],
        firstHarvest: [(s, id) => (s.departments[id]?.engineering.level ?? 1) >= 2],
      },
    });
    const levels = milestoneWorld(byLevel);
    const raise = (department: string) => ({
      at: T0,
      commanderId: 'a',
      command: { type: 'raise-department-level', department },
    });
    const { runs, differences } = compareCatchUp(
      {
        name: 'milestones while away',
        start: departmentsGalaxy('milestones-away'),
        commands: levels.commands,
        timerKinds: levels.timerKinds,
        script: [raise('science'), raise('medical'), raise('engineering')],
        target: T0 + 3 * MS_PER_DAY,
      },
      [
        { kind: 'single' },
        { kind: 'every', ms: MS_PER_HOUR },
        { kind: 'random', seed: 'milestones', minMs: 60_000, maxMs: 2 * MS_PER_HOUR },
      ],
    );
    expect(differences).toEqual([]);
    const run = runs[0];
    if (run === undefined) throw new Error('no run');
    expect(run.rejections).toEqual([]);
    const raised = run.events
      .filter((e) => e.kind === 'department-level-raised')
      .map((e) => [(e.data as { department: string }).department, e.at]);
    expect(raised.map(([d]) => d)).toEqual(['science', 'medical', 'engineering']);
    const at = Object.fromEntries(raised) as Record<string, number>;
    // Each award carries the time of the raise that made it true; 4 and 5 come together.
    expect(milestonesOf(run.state, 'a').awarded).toEqual([
      { number: 1, at: T0 },
      { number: 2, at: at['science'] },
      { number: 3, at: at['medical'] },
      { number: 4, at: at['engineering'] },
      { number: 5, at: at['engineering'] },
    ]);
  });

  it('runs in the game rules: commands and timers check milestones with the rules’ providers', () => {
    const rules = gameRules({ dev: false });
    expect(rules.measures).toBe(MEASURE_PROVIDERS);
    // With no system yet giving any fact, nothing past Expedition is ever met.
    const state = departmentsGalaxy();
    const later = advance(
      { system: rules.tasks, commands: rules.commands, timerKinds: rules.timerKinds },
      state,
      T0 + 14 * MS_PER_DAY,
    );
    expect(awardedNumbers(later.state)).toEqual([1]);
  });
});
