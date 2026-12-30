// Milestone progress (AR-0116): the panel's numbers are the engine's numbers, criterion by
// criterion, and the ladder lists all 21 with the time each was awarded.

import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { departmentsGalaxy, T0 } from '../testing/departments-kit.js';
import { MS_PER_HOUR } from '../time/index.js';
import {
  civilizationMeasures,
  coreMet,
  criterionMet,
  criterionTarget,
  criterionValue,
  MEASURE_PROVIDERS,
  milestone,
  MILESTONE_COUNT,
  milestonesPart,
  PATHS_NEEDED,
  pathsMet,
  unlockName,
  unlocksAt,
  withProviders,
  type MeasureProviders,
  type MilestoneNumber,
} from './index.js';

/** Providers with fixed facts: four flags, some population and holdings. */
const PROVIDERS: MeasureProviders = withProviders(MEASURE_PROVIDERS, {
  population: [() => 900],
  holdings: [
    () => [
      { id: 'h-0', systemId: 'home', sectorId: 'home', distanceFromCapitalLy: 0 },
      { id: 'h-1', systemId: 'other', sectorId: 'home', distanceFromCapitalLy: 3 },
    ],
  ],
  flags: {
    arrivalSystemMapped: [() => true],
    homeWorldFounded: [() => true],
  },
});

/** The galaxy with Commander a awarded milestones 1..n. */
function reachedState(n: number): GalaxyState {
  const state = departmentsGalaxy();
  return {
    ...state,
    milestones: {
      ...state.milestones,
      a: {
        awarded: Array.from({ length: n }, (_, i) => ({ number: i + 1, at: T0 + i * MS_PER_HOUR })),
        closed: n,
      },
    },
  };
}

describe('milestone progress (AR-0116)', () => {
  it('shows Expedition as current and Survey next for a new Commander', () => {
    const part = milestonesPart(departmentsGalaxy(), 'a', MEASURE_PROVIDERS);
    expect(part.current).toEqual({ number: 1, name: 'Expedition', stage: 'vessel' });
    expect(part.next?.number).toBe(2);
    expect(part.next?.name).toBe('Survey');
    expect(part.next?.paths).toBeNull();
    expect(part.next?.coreMet).toBe(false);
    expect(part.next?.core.every((c) => !c.met)).toBe(true);
    expect(part.ladder).toHaveLength(MILESTONE_COUNT);
    expect(part.ladder.map((m) => m.awardedAt)).toEqual([T0, ...Array(20).fill(null)]);
  });

  it('reads every criterion from the same measures the engine awards by', () => {
    for (const reached of [1, 5, 6, 10, 15, 20]) {
      const state = reachedState(reached);
      const part = milestonesPart(state, 'a', PROVIDERS);
      const m = milestone((reached + 1) as MilestoneNumber);
      const measures = civilizationMeasures(state, 'a', PROVIDERS);
      const next = part.next;
      expect(next?.number).toBe(m.number);
      expect(next?.core).toEqual(
        m.core.map((criterion) => ({
          criterion,
          value: criterionValue(measures, criterion),
          target: criterionTarget(criterion),
          met: criterionMet(measures, criterion),
        })),
      );
      expect(next?.coreMet).toBe(coreMet(m, measures));
      expect(next?.pathsMet).toBe(pathsMet(m, measures));
      expect(next?.pathsNeeded).toBe(PATHS_NEEDED);
      if (m.paths === null) {
        expect(next?.paths).toBeNull();
      } else {
        for (const id of ['expansion', 'development', 'influence'] as const) {
          const path = next?.paths?.[id];
          expect(path?.criteria.map((c) => c.criterion)).toEqual(m.paths[id]);
          expect(path?.met).toBe(m.paths[id].every((c) => criterionMet(measures, c)));
        }
      }
      expect(next?.unlocks).toEqual(
        unlocksAt(m.number).map((id) => ({ id, name: unlockName(id) })),
      );
    }
  });

  it('lists the awarded times on the ladder and names unearned milestones with their unlocks', () => {
    const part = milestonesPart(reachedState(3), 'a', PROVIDERS);
    expect(part.ladder.slice(0, 4).map((m) => m.awardedAt)).toEqual([
      T0,
      T0 + MS_PER_HOUR,
      T0 + 2 * MS_PER_HOUR,
      null,
    ]);
    expect(part.ladder[20]).toMatchObject({
      number: 21,
      name: milestone(21).name,
      awardedAt: null,
    });
    expect(part.ladder.every((m) => m.unlocks.length === unlocksAt(m.number).length)).toBe(true);
  });

  it('has no next milestone after the last', () => {
    const part = milestonesPart(reachedState(MILESTONE_COUNT), 'a', PROVIDERS);
    expect(part.next).toBeNull();
    expect(part.current.number).toBe(MILESTONE_COUNT);
  });

  it('shows number 0 before Expedition', () => {
    const part = milestonesPart(departmentsGalaxy(), 'nobody', MEASURE_PROVIDERS);
    expect(part.current).toEqual({ number: 0, name: null, stage: 'vessel' });
    expect(part.next?.number).toBe(1);
  });
});
