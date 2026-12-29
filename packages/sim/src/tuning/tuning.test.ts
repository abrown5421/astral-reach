import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { gameDays, gameYears, GameDurationSchema } from '../time/index.js';
import {
  defineTuning,
  entry,
  listTuning,
  tuning,
  TuningError,
  tuningForQuestion,
  type TuningSource,
} from './index.js';

const count = (value: number, source: TuningSource = { question: 'Q1' }) =>
  entry({ schema: z.number().int().min(0), value, unit: 'count', description: 'A count.', source });

function expectTuningError(fn: () => unknown, path: string, text: string): void {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(TuningError);
    expect((error as TuningError).path).toBe(path);
    expect((error as TuningError).message).toContain(text);
    return;
  }
  expect.fail(`expected TuningError at ${path}`);
}

describe('the registry', () => {
  it('holds the example entry, validated and typed', () => {
    const grace = tuning.lifecycle.neglectGracePeriod;
    expect(grace.value).toBe(gameYears(3));
    expect(grace.unit).toBe('gameDuration');
    expect(grace.source).toEqual({ question: 'Q117' });
    expect(GameDurationSchema.safeParse(grace.value).success).toBe(true);
  });

  it('tags every entry with a question or a settled decision', () => {
    for (const { path, entry: e } of listTuning(tuning)) {
      const tagged = 'question' in e.source || 'settled' in e.source || 'engine' in e.source;
      expect(tagged, path).toBe(true);
      expect(e.description.length, path).toBeGreaterThan(0);
    }
  });
});

describe('tagging', () => {
  it('rejects an entry without a question tag or settled marker', () => {
    expectTuningError(
      () => defineTuning({ area: { value: count(1, {} as TuningSource) } }),
      'area.value',
      'source',
    );
    expectTuningError(
      () => defineTuning({ area: { value: count(1, { question: '117' }) } }),
      'area.value',
      'Q117',
    );
    expectTuningError(
      () => defineTuning({ area: { value: count(1, { settled: 'decision 4' }) } }),
      'area.value',
      '0104',
    );
    expectTuningError(
      () =>
        defineTuning({
          area: { value: count(1, { question: 'Q1', settled: '0001' } as unknown as TuningSource) },
        }),
      'area.value',
      'source',
    );
  });

  it('accepts a settled marker', () => {
    const registry = defineTuning({ area: { value: count(2, { settled: '0104' }) } });
    expect(registry.area.value.source).toEqual({ settled: '0104' });
  });

  it('rejects a missing description or unknown unit', () => {
    expectTuningError(
      () =>
        defineTuning({
          a: {
            b: entry({
              schema: z.number(),
              value: 1,
              unit: 'count',
              description: ' ',
              source: { question: 'Q1' },
            }),
          },
        }),
      'a.b',
      'description',
    );
    expectTuningError(
      () =>
        defineTuning({
          a: {
            b: entry({
              schema: z.number(),
              value: 1,
              unit: 'furlongs' as 'count',
              description: 'x',
              source: { question: 'Q1' },
            }),
          },
        }),
      'a.b',
      'unit',
    );
  });
});

describe('validation', () => {
  it('rejects values that fail their Zod schema', () => {
    expectTuningError(
      () => defineTuning({ area: { value: count(-1) } }),
      'area.value',
      'invalid value',
    );
    expectTuningError(
      () => defineTuning({ area: { value: count(1.5) } }),
      'area.value',
      'invalid value',
    );
    expectTuningError(
      () =>
        defineTuning({
          time: {
            wait: entry({
              schema: GameDurationSchema,
              value: -5,
              unit: 'gameDuration',
              description: 'A wait.',
              source: { question: 'Q1' },
            }),
          },
        }),
      'time.wait',
      'invalid value',
    );
  });

  it('rejects leaves that are not entries and badly named keys', () => {
    expectTuningError(() => defineTuning({ area: { value: 3 } } as never), 'area.value', 'entry()');
    expectTuningError(
      () => defineTuning({ 'Bad-Key': { value: count(1) } }),
      'Bad-Key',
      'lowerCamelCase',
    );
  });

  it('stores the parsed value', () => {
    const registry = defineTuning({
      a: {
        odds: entry({
          schema: z.coerce.number(),
          value: '0.25',
          unit: 'fraction',
          description: 'Odds.',
          source: { question: 'Q1' },
        }),
      },
    });
    expect(registry.a.odds.value).toBe(0.25);
  });
});

describe('listing', () => {
  const registry = defineTuning({
    travel: {
      jumpCooldown: count(1, { question: 'Q97' }),
      probeCost: count(2, { question: 'Q97' }),
    },
    combat: {
      pressure: count(3, { question: 'Q90' }),
      settledThing: count(4, { settled: '0059' }),
    },
    deep: { nested: { area: { value: count(5, { question: 'Q97' }) } } },
  });

  it('lists every entry with its path', () => {
    expect(listTuning(registry).map((e) => e.path)).toEqual([
      'travel.jumpCooldown',
      'travel.probeCost',
      'combat.pressure',
      'combat.settledThing',
      'deep.nested.area.value',
    ]);
  });

  it('lists entries by question', () => {
    expect(tuningForQuestion(registry, 'Q97').map((e) => e.path)).toEqual([
      'travel.jumpCooldown',
      'travel.probeCost',
      'deep.nested.area.value',
    ]);
    expect(tuningForQuestion(registry, 'Q90').map((e) => e.entry.value)).toEqual([3]);
    expect(tuningForQuestion(registry, 'Q999')).toEqual([]);
    expect(tuningForQuestion(tuning, 'Q117').map((e) => e.path)).toEqual([
      'lifecycle.joinRateLimitMax',
      'lifecycle.joinRateLimitWindow',
      'lifecycle.inviteCodeCap',
      'lifecycle.inviteAttemptMax',
      'lifecycle.enrollmentWindow',
      'lifecycle.neglectGracePeriod',
      'lifecycle.neglectDecayPace',
    ]);
  });
});

describe('immutability', () => {
  it('cannot be changed at runtime', () => {
    const registry = defineTuning({
      a: {
        list: entry({
          schema: z.array(z.number()),
          value: [1, 2],
          unit: 'count',
          description: 'A list.',
          source: { question: 'Q1' },
        }),
      },
    });
    const mutable = registry as unknown as {
      a: { list: { value: number[]; unit: string }; extra?: unknown };
      b?: unknown;
    };
    expect(() => {
      mutable.a.list.unit = 'fraction';
    }).toThrow(TypeError);
    expect(() => {
      mutable.a.list.value.push(3);
    }).toThrow(TypeError);
    expect(() => {
      mutable.b = {};
    }).toThrow(TypeError);
    expect(() => {
      mutable.a.extra = {};
    }).toThrow(TypeError);
    expect(registry.a.list.value).toEqual([1, 2]);
  });

  it('freezes the shared registry too', () => {
    expect(Object.isFrozen(tuning)).toBe(true);
    expect(Object.isFrozen(tuning.lifecycle.neglectGracePeriod)).toBe(true);
    expect(() => {
      (tuning.lifecycle.neglectGracePeriod as { value: number }).value = gameDays(1);
    }).toThrow(TypeError);
  });
});
