// Estimates and survey capability (AR-0135; 0054 8g, 0100 S3): ranges always contain the truth,
// narrow with level and capability, and are the same for the same inputs.
import { describe, expect, it } from 'vitest';
import { createRng } from '../rng/index.js';
import { departmentsGalaxy } from '../testing/departments-kit.js';
import { tuning } from '../tuning/index.js';
import { arrivalSystemOf, STAND_IN_LOCATION } from './location.js';
import {
  estimateAmount,
  groupThousands,
  placement,
  scienceBonus,
  spreadFor,
  surveyCapability,
} from './estimates.js';
import { galaxyOf, surveyedSystem, type SurveyedSystem } from './generation.js';
import { recordSurvey } from './knowledge.js';
import { knowledgePart } from './view.js';

const width = (e: { low: number; high: number }) => e.high / e.low;

describe('estimate ranges (0100 S3)', () => {
  it('always contain the truth, over many amounts, places and capabilities', () => {
    const rng = createRng([1, 3, 5, 0x135]);
    const problems: string[] = [];
    for (let i = 0; i < 20_000; i += 1) {
      const amount = Math.round(10 ** (1 + rng.nextFloat() * 6) * 1000) / 1000;
      const level = rng.nextFloat() < 0.5 ? 2 : 3;
      const capability = 1 + Math.floor(rng.nextFloat() * 8);
      const place = rng.nextFloat();
      const e = estimateAmount(amount, level, capability, place);
      if (!(e.low <= amount && amount <= e.high)) {
        problems.push(`${amount} L${level} c${capability} p${place}: ${e.low}–${e.high}`);
      }
    }
    expect(problems).toEqual([]);
  }, 30_000);

  it('are narrower at a higher level or capability', () => {
    for (let capability = 1; capability <= 6; capability += 1) {
      expect(spreadFor(3, capability)).toBeLessThan(spreadFor(2, capability));
      expect(spreadFor(2, capability + 1)).toBeLessThan(spreadFor(2, capability));
      expect(spreadFor(3, capability + 1)).toBeLessThan(spreadFor(3, capability));
      expect(spreadFor(3, capability)).toBeGreaterThan(1);
    }
    const amount = 123_456;
    const detailed = estimateAmount(amount, 2, 1, 0.4);
    const ground = estimateAmount(amount, 3, 1, 0.4);
    const better = estimateAmount(amount, 3, 4, 0.4);
    expect(width(ground)).toBeLessThan(width(detailed));
    expect(width(better)).toBeLessThan(width(ground));
    // The truth stays put as the range narrows, so a narrower range lies inside a wider one.
    expect(ground.low).toBeGreaterThanOrEqual(detailed.low);
    expect(ground.high).toBeLessThanOrEqual(detailed.high);
  });

  it('are the same for the same inputs, and seeded per Commander and body', () => {
    const state = departmentsGalaxy('estimates', ['a', 'b']);
    const key = { systemId: 's-1-1:0-0:0', bodyId: 'b1', depositId: 'd1' };
    expect(placement(state, 'a', key)).toBe(placement(state, 'a', key));
    expect(estimateAmount(5000, 2, 1, placement(state, 'a', key))).toEqual(
      estimateAmount(5000, 2, 1, placement(state, 'a', key)),
    );
    const places = new Set(
      ['a', 'b'].flatMap((c) =>
        ['b1', 'b2', 'b3'].map((bodyId) => placement(state, c, { ...key, bodyId })),
      ),
    );
    expect(places.size).toBe(6);
  });

  it('read as rounded kilograms with grouped thousands', () => {
    expect(groupThousands(1234567)).toBe('1,234,567');
    expect(groupThousands(0.15)).toBe('0.15');
    const e = estimateAmount(4321, 2, 1, 0.5);
    expect(e.text).toBe(`roughly ${groupThousands(e.low)}–${groupThousands(e.high)} kg`);
    expect(e.low).toBe(Number(e.low.toPrecision(2)));
    expect(e.high).toBe(Number(e.high.toPrecision(2)));
  });
});

describe('survey capability (0054 8g)', () => {
  it('adds Science’s bonus to the milestone tier', () => {
    const bonus = tuning.surveying.scienceCapabilityBonus.value;
    expect(scienceBonus(1)).toBe(bonus[0]);
    expect(scienceBonus(5)).toBe(bonus[4]);
    expect(scienceBonus(9)).toBe(bonus[4]);
    for (let level = 1; level < 5; level += 1) {
      expect(scienceBonus(level + 1)).toBeGreaterThanOrEqual(scienceBonus(level));
    }
    const state = departmentsGalaxy('capability', ['a']);
    expect(surveyCapability(state, 'a')).toBeGreaterThanOrEqual(1);
  });
});

describe('estimates in the view', () => {
  it('give each mapped deposit a range, narrowed by a better re-survey', () => {
    const state = departmentsGalaxy('estimates-view', ['a']);
    const system = surveyedSystem(galaxyOf(state), arrivalSystemOf(state, 'a')) as SurveyedSystem;
    const body = system.bodies.find((b) => (system.bodyDetail(b.id)?.deposits.length ?? 0) > 0);
    if (body === undefined) throw new Error('no body with deposits');
    const truth = system.bodyDetail(body.id)?.deposits ?? [];
    const deposits = (capability: number) => {
      const next = recordSurvey(state, 'a', system.system.id, body.id, 2, capability);
      const known = knowledgePart(next, 'a', STAND_IN_LOCATION).systems[0]?.bodies.find(
        (b) => b.id === body.id,
      );
      return known?.detailed?.deposits ?? [];
    };
    const first = deposits(1);
    const better = deposits(3);
    expect(first.map((d) => d.id)).toEqual(truth.map((d) => d.id));
    first.forEach((d, i) => {
      const amount = truth[i]?.amount ?? 0;
      expect(d.estimate.low).toBeLessThanOrEqual(amount);
      expect(d.estimate.high).toBeGreaterThanOrEqual(amount);
      const after = better[i]?.estimate;
      expect(after && width(after)).toBeLessThanOrEqual(width(d.estimate));
    });
  }, 30_000);
});
