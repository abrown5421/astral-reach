// The milestone ladder (AR-0110): all 21 milestones parse and match 0098 M2 and the ladder of 0066
// and 0098 M3.

import { describe, expect, it } from 'vitest';
import { tuning } from '../tuning/index.js';
import {
  MILESTONE_COUNT,
  MILESTONES,
  MilestoneSchema,
  PATH_IDS,
  milestone,
  type Criterion,
  type Milestone,
} from './index.js';

/** A criterion in short form, for comparing against the 0098 table: `population>=500`. */
function short(c: Criterion): string {
  if (!('atLeast' in c)) return c.measure;
  if (c.measure === 'homeWorldStructures')
    return `homeWorldStructures(mark${c.minMark})>=${c.atLeast}`;
  if (c.measure === 'departmentsAtLevel') return `departmentsAtLevel(${c.level})>=${c.atLeast}`;
  if (c.measure === 'interstellarPowerPartners') {
    return `interstellarPowerPartners(${c.minTier ?? 'any'})>=${c.atLeast}`;
  }
  return `${c.measure}>=${c.atLeast}`;
}

const allCriteria = (m: Milestone): Criterion[] => [
  ...m.core,
  ...(m.paths === null ? [] : PATH_IDS.flatMap((p) => m.paths?.[p] ?? [])),
];

describe('the milestone ladder (AR-0110)', () => {
  it('has all 21 milestones, in order, each parsing', () => {
    expect(MILESTONES).toHaveLength(MILESTONE_COUNT);
    MILESTONES.forEach((m, i) => {
      expect(m.number).toBe(i + 1);
      expect(MilestoneSchema.safeParse(m).success).toBe(true);
      expect(milestone(m.number)).toBe(m);
    });
    expect(MILESTONES.map((m) => m.name)).toEqual([
      'Expedition',
      'Survey',
      'Landfall',
      'Settlement',
      'Small Colony',
      'Outpost',
      'Colony',
      'Township',
      'Planetary Society',
      'Interstellar Colony',
      'System Network',
      'Stellar Nation',
      'Multi-System Nation',
      'Sector Presence',
      'Sector Power',
      'Regional Power',
      'Galactic Presence',
      'Galactic Power',
      'Great Power',
      'Ascendancy',
      'Galactic Empire',
    ]);
    expect(milestone(5).id).toBe('small-colony');
    expect(milestone(13).id).toBe('multi-system-nation');
  });

  it('puts each milestone in its interface stage: Vessel 1–2, Home System 3–5, Sector 6–16, Galactic 17–21', () => {
    const stages = MILESTONES.map((m) => m.stage);
    expect(stages).toEqual([
      ...Array<string>(2).fill('vessel'),
      ...Array<string>(3).fill('home-system'),
      ...Array<string>(11).fill('sector'),
      ...Array<string>(5).fill('galactic'),
    ]);
  });

  it('gives milestones 1–5 a core requirement only, and 6–21 all three paths', () => {
    for (const m of MILESTONES) {
      if (m.number <= 5) expect(m.paths, m.name).toBeNull();
      else expect(Object.keys(m.paths ?? {}).sort(), m.name).toEqual([...PATH_IDS].sort());
    }
  });

  it('matches the core requirements of 0098 M2', () => {
    expect(MILESTONES.map((m) => m.core.map(short))).toEqual([
      ['started'],
      ['arrivalSystemMapped'],
      ['homeWorldFounded'],
      ['firstWaveAwake', 'firstHarvest'],
      ['population>=500'],
      ['holdings>=1'],
      ['population>=1500'],
      ['population>=3000', 'homeWorldStructures(mark1)>=20'],
      ['homeWorldStructures(mark1)>=40', 'homeWorldStructures(mark2)>=3'],
      ['systemsWithHoldings>=2'],
      ['systemsWithHoldings>=3'],
      ['population>=12000', 'systemsWithHoldings>=4'],
      ['systemsWithHoldings>=6'],
      ['systemsInBestSector>=6'],
      ['population>=40000', 'systemsWithHoldings>=10'],
      ['sectorsWithHoldings>=3'],
      ['farthestHoldingLy>=3000'],
      ['population>=100000', 'sectorsWithHoldings>=5'],
      ['population>=180000', 'sectorsWithHoldings>=7'],
      ['population>=280000', 'sectorsWithHoldings>=9'],
      ['population>=400000', 'sectorsWithHoldings>=12'],
    ]);
  });

  it('matches the path requirements of 0098 M2, as amended by 0125', () => {
    const rows = MILESTONES.filter((m) => m.paths !== null).map((m) => [
      m.number,
      m.paths?.expansion.map(short),
      m.paths?.development.map(short),
      m.paths?.influence.map(short),
    ]);
    const ip = (n: number, tier = 'any') => `interstellarPowerPartners(${tier})>=${n}`;
    const row = (
      n: number,
      holdings: number,
      structures: number,
      departments: number,
      level: number,
      influence: string[],
    ) => [
      n,
      [`holdings>=${holdings}`],
      [`structuresWeighted>=${structures}`, `departmentsAtLevel(${level})>=${departments}`],
      influence,
    ];
    const p = (n: number) => `influencePartners>=${n}`;
    expect(rows).toEqual([
      row(6, 2, 15, 3, 2, [p(1)]),
      row(7, 3, 25, 5, 2, [p(2)]),
      row(8, 4, 40, 3, 3, [p(3)]),
      row(9, 5, 55, 6, 3, [p(3)]),
      row(10, 6, 70, 8, 3, [p(4)]),
      row(11, 8, 90, 10, 3, [p(5)]), // 0125: 0098 had 3 at level 4
      row(12, 10, 110, 5, 4, [p(6)]),
      row(13, 13, 135, 8, 4, [p(7)]),
      row(14, 16, 160, 10, 4, [p(8)]),
      row(15, 20, 200, 12, 4, [p(9), ip(1)]),
      row(16, 25, 250, 3, 5, [p(10), ip(1)]),
      row(17, 30, 300, 5, 5, [p(12), ip(2)]),
      row(18, 38, 370, 8, 5, [p(14), ip(2, 'allied')]),
      row(19, 46, 450, 10, 5, [p(16), ip(3)]),
      row(20, 55, 540, 12, 5, [p(18), ip(3, 'allied')]),
      row(21, 65, 650, 12, 5, [p(20), ip(4, 'allied')]),
    ]);
  });

  it('never uses Influence in a core requirement (0066 49f)', () => {
    const influence = new Set(['influencePartners', 'interstellarPowerPartners']);
    for (const m of MILESTONES) {
      expect(
        m.core.filter((c) => influence.has(c.measure)),
        m.name,
      ).toEqual([]);
    }
  });

  it('asks for all 12 departments at level 5 for Galactic Empire', () => {
    expect(milestone(21).paths?.development).toContainEqual({
      measure: 'departmentsAtLevel',
      atLeast: 12,
      level: 5,
    });
  });

  it('unlocks what the ladder lists, the Translocator Schematic at 16, 19 and 20', () => {
    const with_ = (key: string) =>
      MILESTONES.filter((m) => m.unlocks.includes(key)).map((m) => m.number);
    expect(with_('translocator-schematic-1')).toEqual([16]);
    expect(with_('translocator-schematic-2')).toEqual([19]);
    expect(with_('translocator-schematic-3')).toEqual([20]);
    expect(with_('department-level-2')).toEqual([4]);
    expect(with_('department-level-3')).toEqual([7]);
    expect(with_('department-level-4')).toEqual([11]);
    expect(with_('department-level-5')).toEqual([15]);
    expect(with_('jump-stage-2')).toEqual([5]);
    expect(with_('jump-stage-3')).toEqual([10]);
    expect(with_('jump-stage-4')).toEqual([15]);
    expect(with_('mint')).toEqual([16]);
    expect(with_('genetics')).toEqual([6]);
    // Every milestone brings something new (0066 49d), and no unlock comes twice.
    for (const m of MILESTONES) expect(m.unlocks.length, m.name).toBeGreaterThan(0);
    const all = MILESTONES.flatMap((m) => m.unlocks);
    expect(new Set(all).size).toBe(all.length);
  });

  it('takes every amount from tuning entries settled by 0098 (Q96)', () => {
    for (const [key, e] of Object.entries(tuning.milestones)) {
      // Survey capability tiers are puzzle numbers, still open (Q105; AR-0113), and the
      // "much weaker" gap stays tunable in Q90 (AR-0114).
      const open: Record<string, string> = { surveyCapability: 'Q105', muchWeakerGap: 'Q90' };
      expect(e.source, key).toEqual(key in open ? { question: open[key] } : { settled: '0098' });
    }
    // Every criterion with an amount is positive and whole except distance.
    for (const m of MILESTONES) {
      for (const c of allCriteria(m)) {
        if ('atLeast' in c) expect(c.atLeast, `${m.name} ${c.measure}`).toBeGreaterThan(0);
      }
    }
  });
});
