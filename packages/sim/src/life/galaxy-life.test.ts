import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import { tuning } from '../tuning/index.js';
import { balanceDispositions, enclaveStance } from './galaxy-life.js';
import type { Enclave } from './schemas.js';

const tools = GENERATOR_V1;
const inv = tuning.life.invariants.value;
const seed = tools.seeds.root('galaxy-life-1');
const galaxy = tools.space.galaxy(seed);
const life = tools.life.galaxy(seed, galaxy);

const withDisposition = (enclaves: readonly Enclave[], d: number): Enclave[] =>
  enclaves.map((e) => ({ ...e, civilization: { ...e.civilization, diplomaticDisposition: d } }));

describe('galaxy life (AR-0090)', () => {
  it('builds each part once and from the generator', () => {
    expect(life.enclaves()).toBe(life.enclaves());
    expect(life.history()).toBe(life.history());
    expect(life.placements().length).toBeGreaterThan(0);
    expect(life.enclaves().map((e) => e.id)).toEqual(life.placements().map((p) => p.id));
    expect(life.bonded().length).toBeGreaterThanOrEqual(tuning.life.bonded.value.count[0]);
    const again = tools.life.galaxy(seed, tools.space.galaxy(seed));
    expect(again.enclaves()).toEqual(life.enclaves());
  }, 120_000);

  it('passes every life invariant', () => {
    expect(life.problems([])).toEqual([]);
  }, 120_000);

  it('moves one Enclave when every one would be Hostile or every one Friendly', () => {
    const enclaves = life.enclaves();
    for (const [all, want, value] of [
      [10, 'friendly', inv.fallback.toFriendly[0]],
      [90, 'hostile', inv.fallback.toHostile[0]],
    ] as const) {
      const out = balanceDispositions(seed, tools, withDisposition(enclaves, all));
      const moved = out.filter((e) => e.civilization.diplomaticDisposition !== all);
      expect(moved).toHaveLength(1);
      expect(moved[0]?.civilization.diplomaticDisposition).toBe(value);
      expect(moved[0] && enclaveStance(moved[0])).toBe(want);
      expect(balanceDispositions(seed, tools, withDisposition(enclaves, all))).toEqual(out);
    }
    // A mixed galaxy, or one that's all neutral, is left as generated.
    expect(balanceDispositions(seed, tools, enclaves)).toEqual(enclaves);
    const neutral = withDisposition(enclaves, 50);
    expect(balanceDispositions(seed, tools, neutral)).toEqual(neutral);
  });
});
