// The unlock registry (AR-0113): every unlock registered once, and every cap changes exactly at
// its milestone.

import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { departmentsGalaxy, T0 } from '../testing/departments-kit.js';
import { tuning } from '../tuning/index.js';
import {
  canBuildTranslocator,
  cargoTier,
  commsRange,
  departmentLevelCap,
  interfaceStage,
  isUnlocked,
  jumpStage,
  MILESTONE_COUNT,
  milestoneInterface,
  MILESTONES,
  storageTier,
  surveyCapabilityTier,
  unlock,
  UNLOCKS,
  unlocksAt,
  unlocksOf,
} from './index.js';

const base = departmentsGalaxy('unlocks');

/** The galaxy with Commander `a` awarded milestones 1 to `n` (none for 0). */
function at(n: number): GalaxyState {
  const awarded = Array.from({ length: n }, (_, i) => ({ number: i + 1, at: T0 }));
  return { ...base, milestones: { ...base.milestones, a: { awarded, closed: 0 } } };
}

const every = Array.from({ length: MILESTONE_COUNT + 1 }, (_, n) => n);

/** The value a step function has at `n`: the last step at or below it. */
const stepped = <T>(n: number, first: T, steps: ReadonlyArray<readonly [number, T]>): T =>
  steps.reduce((value, [from, next]) => (n >= from ? next : value), first);

describe('the unlock registry', () => {
  it('registers every unlock on the ladder once, with its milestone', () => {
    const ids = UNLOCKS.map((u) => u.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const m of MILESTONES) {
      for (const id of m.unlocks) expect(unlock(id).milestone).toBe(m.number);
    }
  });

  it('registers 0066 49k and 0098 M3 unlocks at their milestones', () => {
    const expected: Record<string, number> = {
      bridge: 1,
      'system-map': 1,
      departments: 1,
      'local-star-chart': 2,
      'cargo-tier-2': 2,
      farming: 3,
      logistics: 3,
      'colonial-charter': 3,
      'pvp-grace-period': 3,
      'department-level-2': 4,
      'storage-tier-2': 4,
      'jump-stage-2': 5,
      'comms-nearby-systems': 5,
      'sector-map': 6,
      genetics: 6,
      'department-level-3': 7,
      shipyard: 7,
      policies: 8,
      'comms-sector': 9,
      'jump-stage-3': 10,
      'department-level-4': 11,
      'diplomacy-options': 12,
      'advanced-structures': 13,
      'logistics-networks': 14,
      'jump-stage-4': 15,
      'department-level-5': 15,
      mint: 16,
      'translocator-schematic-1': 16,
      'galaxy-map': 17,
      'comms-galaxy': 17,
      'nutrillium-hybrids': 18,
      'translocator-schematic-2': 19,
      'translocator-schematic-3': 20,
      'galactic-empire-title': 21,
      'galaxy-history-entry': 21,
    };
    for (const [id, number] of Object.entries(expected)) expect(unlock(id).milestone).toBe(number);
  });

  it('registers the survey capability tiers at the tuning milestones', () => {
    tuning.milestones.surveyCapability.value.forEach((number, i) => {
      expect(unlock(`survey-capability-${i + 2}`).milestone).toBe(number);
    });
  });

  it('lists unlocks in milestone order', () => {
    const numbers = UNLOCKS.map((u) => u.milestone);
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
    expect(unlocksAt(1)).toEqual(['bridge', 'system-map', 'departments']);
  });

  it("refuses an ID it doesn't know", () => {
    expect(() => isUnlocked(at(21), 'a', 'warp-gate')).toThrow('no unlock warp-gate');
  });

  it('holds an unlock from its milestone on, and nothing before Expedition', () => {
    expect(unlocksOf(at(0), 'a')).toEqual([]);
    expect(unlocksOf(base, 'nobody')).toEqual([]);
    for (const n of every) {
      expect(unlocksOf(at(n), 'a')).toEqual(
        UNLOCKS.filter((u) => u.milestone <= n).map((u) => u.id),
      );
      for (const u of UNLOCKS) expect(isUnlocked(at(n), 'a', u.id)).toBe(u.milestone <= n);
    }
  });
});

describe('the caps change exactly at their milestones', () => {
  it.each(every)('at milestone %i', (n) => {
    const state = at(n);
    expect(departmentLevelCap(state, 'a')).toBe(
      stepped(n, 1, [
        [4, 2],
        [7, 3],
        [11, 4],
        [15, 5],
      ]),
    );
    expect(jumpStage(state, 'a')).toBe(
      stepped(n, 1, [
        [5, 2],
        [10, 3],
        [15, 4],
      ]),
    );
    expect(cargoTier(state, 'a')).toBe(stepped(n, 1, [[2, 2]]));
    expect(storageTier(state, 'a')).toBe(stepped(n, 1, [[4, 2]]));
    expect(surveyCapabilityTier(state, 'a')).toBe(
      stepped(
        n,
        1,
        tuning.milestones.surveyCapability.value.map((m, i) => [m, i + 2] as const),
      ),
    );
    expect(commsRange(state, 'a')).toBe(
      stepped<string>(n, 'system', [
        [5, 'nearby-systems'],
        [9, 'sector'],
        [17, 'galaxy'],
      ]),
    );
    expect(interfaceStage(state, 'a')).toBe(
      stepped<string>(n, 'vessel', [
        [3, 'home-system'],
        [6, 'sector'],
        [17, 'galactic'],
      ]),
    );
    expect(canBuildTranslocator(state, 'a')).toBe(n >= 20);
  });

  it('needs all three schematic pieces for the Translocator', () => {
    expect(canBuildTranslocator(at(16), 'a')).toBe(false);
    expect(canBuildTranslocator(at(19), 'a')).toBe(false);
    expect(canBuildTranslocator(at(20), 'a')).toBe(true);
  });
});

describe('the interface from milestones', () => {
  it('gives the stage and unlock keys', () => {
    expect(milestoneInterface(at(6), 'a')).toEqual({
      stage: 'sector',
      unlocks: [...unlocksOf(at(6), 'a')],
    });
    expect(milestoneInterface(at(1), 'a').stage).toBe('vessel');
    expect(milestoneInterface(base, 'nobody')).toEqual({ stage: 'vessel', unlocks: [] });
  });

  it('matches the stage each milestone names', () => {
    for (const m of MILESTONES) {
      expect(interfaceStage(at(m.number), 'a')).toBe(m.stage);
    }
  });
});
