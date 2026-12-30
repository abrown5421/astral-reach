// The duration formula (AR-0104; 0055 46f, 0062 92a).

import { describe, expect, it } from 'vitest';
import {
  advance,
  departmentsGalaxy,
  neutralMorale,
  must,
  standInWorld,
  T0,
  withCrew,
} from '../testing/departments-kit.js';
import { gameDays, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import {
  crewFactor,
  levelFactor,
  moraleFactor,
  MAX_DEPARTMENT_LEVEL,
  taskDuration,
  taskSlots,
  tasksOf,
} from './index.js';

const world = standInWorld();
const d = tuning.departments;

describe('the duration factors (AR-0104)', () => {
  it('keep the crew factor within its bounds: more crew is faster', () => {
    const [fastest, slowest] = d.crewFactorBounds.value;
    let previous = Infinity;
    for (const crew of [0, 1, 2, 5, 10, 20, 40, 90, 500]) {
      const factor = crewFactor(crew);
      expect(factor).toBeGreaterThanOrEqual(fastest);
      expect(factor).toBeLessThanOrEqual(slowest);
      expect(factor).toBeLessThanOrEqual(previous);
      previous = factor;
    }
    expect(crewFactor(d.crewReference.value)).toBe(1);
    expect(crewFactor(500)).toBe(fastest);
    expect(crewFactor(40)).toBeCloseTo(0.6, 5);
  });

  it('run a department with no crew at minimum speed, in one slot (0062 92a)', () => {
    expect(crewFactor(0)).toBe(d.crewFactorBounds.value[1]);
    const department = {
      unlocked: true,
      level: MAX_DEPARTMENT_LEVEL,
      crew: 0,
      head: null,
      candidates: [],
    };
    expect(taskSlots(department)).toBe(1);
    expect(taskSlots({ ...department, crew: 1 })).toBe(d.taskSlotsByLevel.value[4]);

    const state = withCrew(neutralMorale(departmentsGalaxy('no-crew')), 'a', 'science', 0);
    const started = must(world, state, { type: 'start-task', kind: 'survey' }, T0);
    const task = tasksOf(started.state, 'a').running[0];
    expect(task?.breakdown.crew).toBe(d.crewFactorBounds.value[1]);
    expect(task?.endsAt).toBe(T0 + toRealMs(gameDays(20)));
    const done = advance(world, started.state, T0 + toRealMs(gameDays(20)));
    expect(done.events.map((e) => e.kind)).toContain('task-completed');
  });

  it('give each level its factor, faster as levels rise', () => {
    const factors = [1, 2, 3, 4, 5].map(levelFactor);
    expect(factors).toEqual(d.levelFactors.value);
    for (let i = 1; i < factors.length; i++) {
      expect(factors[i]).toBeLessThan(factors[i - 1] as number);
    }
  });

  it('keep every factor tagged Q118', () => {
    for (const entry of [
      d.crewReference,
      d.crewExponent,
      d.crewFactorBounds,
      d.headFactorBounds,
      d.levelFactors,
      d.moraleFactorBounds,
    ]) {
      expect(entry.source).toEqual({ question: 'Q118' });
    }
  });
});

describe('a task’s duration (AR-0104)', () => {
  it('is the base times every factor, and the breakdown says so', () => {
    for (const crew of [0, 3, 10, 27]) {
      for (const level of [1, 3, 5]) {
        const state = withCrew(departmentsGalaxy('breakdown'), 'a', 'science', crew);
        const own = state.departments['a'];
        if (own === undefined) throw new Error('no departments');
        const leveled = {
          ...state,
          departments: { a: { ...own, science: { ...own.science, level } } },
        };
        const breakdown = taskDuration(leveled, 'a', 'science', gameDays(10), T0);
        expect(breakdown.crew).toBe(crewFactor(crew));
        expect(breakdown.level).toBe(levelFactor(level));
        expect(breakdown.head).toBe(1);
        // Crew morale: favor with the Crew, 60 at the start (AR-0121).
        expect(breakdown.morale).toBe(moraleFactor(60));
        expect(breakdown.duration).toBeCloseTo(
          breakdown.base * breakdown.crew * breakdown.head * breakdown.level * breakdown.morale,
          6,
        );
      }
    }
  });

  it('never becomes near-instant or endless', () => {
    const [crewLow, crewHigh] = d.crewFactorBounds.value;
    const [headLow, headHigh] = d.headFactorBounds.value;
    const [moraleLow, moraleHigh] = d.moraleFactorBounds.value;
    const levels = d.levelFactors.value;
    const fastest = crewLow * headLow * Math.min(...levels) * moraleLow;
    const slowest = crewHigh * headHigh * Math.max(...levels) * moraleHigh;
    expect(fastest).toBeGreaterThan(0.2);
    expect(slowest).toBeLessThan(4);
  });

  it('is fixed when the task starts: later crew changes don’t alter it', () => {
    const started = must(
      world,
      departmentsGalaxy('fixed'),
      { type: 'start-task', kind: 'survey' },
      T0,
    );
    const before = tasksOf(started.state, 'a').running[0];
    const shrunk = withCrew(started.state, 'a', 'science', 1);
    expect(tasksOf(shrunk, 'a').running[0]).toEqual(before);
    const done = advance(world, shrunk, before?.endsAt as number);
    expect(done.events.map((e) => e.kind)).toContain('task-completed');
  });

  it('follows the seeded crew split for a real Commander', () => {
    const state = departmentsGalaxy('seeded', ['a'], { seededCrew: true });
    const crew = state.departments['a']?.engineering.crew as number;
    const breakdown = taskDuration(state, 'a', 'engineering', gameDays(10), T0);
    expect(breakdown.crew).toBe(crewFactor(crew));
  });
});
