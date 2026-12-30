// Milestone solvability (AR-0117; CLAUDE.md shared-galaxy rules 10 and 11). For every milestone
// with paths, the core requirement and any two of the three paths are enough: no path is required.
// Influence is never part of a core requirement, and the caps the ladder unlocks let each path be
// met, except one known canon gap (flagged for a design call).

import { describe, expect, it } from 'vitest';
import { departmentsGalaxy, T0 } from '../testing/departments-kit.js';
import {
  COUNT_MEASURES,
  criterionTarget,
  departmentLevelCap,
  FAVOR_TIERS,
  FLAG_MEASURES,
  milestoneMet,
  MILESTONES,
  PATH_IDS,
  pathsMet,
  type CivilizationMeasures,
  type Criterion,
  type FavorTier,
  type Milestone,
  type PathId,
} from './index.js';

type Count = (typeof COUNT_MEASURES)[number];

/** Fixture measures: nothing at all until `meet` raises what the criteria name, exactly to target. */
function fixtureMeasures(criteria: readonly Criterion[]): CivilizationMeasures {
  const counts = Object.fromEntries(COUNT_MEASURES.map((m) => [m, 0])) as Record<Count, number>;
  const flags = Object.fromEntries(FLAG_MEASURES.map((f) => [f, false])) as Record<
    (typeof FLAG_MEASURES)[number],
    boolean
  >;
  const structures: [number, number][] = [];
  const departments: [number, number][] = [];
  const powers: [FavorTier | null, number][] = [];
  for (const c of criteria) {
    const target = criterionTarget(c);
    switch (c.measure) {
      case 'homeWorldStructures':
        structures.push([c.minMark, target]);
        break;
      case 'departmentsAtLevel':
        departments.push([c.level, target]);
        break;
      case 'interstellarPowerPartners':
        powers.push([c.minTier, target]);
        break;
      case 'started':
      case 'arrivalSystemMapped':
      case 'homeWorldFounded':
      case 'firstWaveAwake':
      case 'firstHarvest':
        flags[c.measure] = true;
        break;
      default:
        counts[c.measure] = Math.max(counts[c.measure], target);
    }
  }
  const rank = (tier: FavorTier | null) => (tier === null ? -1 : FAVOR_TIERS.indexOf(tier));
  // What's met at a stricter setting is met at a looser one too.
  const best = <K>(table: readonly [K, number][], covers: (have: K) => boolean) =>
    Math.max(0, ...table.filter(([have]) => covers(have)).map(([, n]) => n));
  return {
    ...counts,
    flags,
    homeWorldStructures: (minMark) => best(structures, (have) => have >= minMark),
    departmentsAtLevel: (level) => best(departments, (have) => have >= level),
    interstellarPowerPartners: (minTier) => best(powers, (have) => rank(have) >= rank(minTier)),
  } as CivilizationMeasures;
}

const withPaths = (m: Milestone, ids: readonly PathId[]): Criterion[] => [
  ...m.core,
  ...ids.flatMap((id) => (m.paths === null ? [] : m.paths[id])),
];

const pairs: readonly (readonly [PathId, PathId])[] = [
  ['expansion', 'development'],
  ['expansion', 'influence'],
  ['development', 'influence'],
];

describe('milestone solvability (AR-0117)', () => {
  const withPathsAll = MILESTONES.filter((m) => m.paths !== null);

  it('gives paths to every milestone from 6 to 21', () => {
    expect(withPathsAll.map((m) => m.number)).toEqual(Array.from({ length: 16 }, (_, i) => i + 6));
  });

  it.each(withPathsAll.map((m) => [m.number, m] as const))(
    'milestone %i: the core and any two paths are enough; one is not',
    (_n, m) => {
      for (const pair of pairs) {
        const measures = fixtureMeasures(withPaths(m, pair));
        expect(milestoneMet(m, measures), `${m.name}: ${pair.join(' + ')}`).toBe(true);
        expect(pathsMet(m, measures)).toBeGreaterThanOrEqual(2);
      }
      for (const single of PATH_IDS) {
        const measures = fixtureMeasures(withPaths(m, [single]));
        expect(milestoneMet(m, measures), `${m.name}: ${single} alone`).toBe(false);
      }
    },
  );

  it('never puts Influence in a core requirement', () => {
    for (const m of MILESTONES) {
      for (const c of m.core) {
        expect(['influencePartners', 'interstellarPowerPartners'], m.name).not.toContain(c.measure);
      }
    }
  });

  it('lets each Development path reach its department level before it is needed, but for 11', () => {
    const base = departmentsGalaxy('solvability');
    const reachedBy = (n: number) => {
      const awarded = Array.from({ length: n }, (_, i) => ({ number: i + 1, at: T0 }));
      return departmentLevelCap({ ...base, milestones: { a: { awarded, closed: 0 } } }, 'a');
    };
    const out = withPathsAll.filter((m) =>
      (m.paths?.development ?? []).some(
        (c) => c.measure === 'departmentsAtLevel' && c.level > reachedBy(m.number - 1),
      ),
    );
    // Canon gap, flagged for a design call: 0098 gives System Network (11) "3 departments at level
    // 4", but level 4 unlocks at 11 itself, so its Development path can't be met there and the other
    // two are required. The 2-of-3 rule still leaves a way forward (Expansion + Influence).
    expect(out.map((m) => m.number)).toEqual([11]);
  });
});
