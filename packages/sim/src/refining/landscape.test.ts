// The refining landscape (AR-0157; 0060 40a–40c, R1–R2, R6).
import { describe, expect, it } from 'vitest';
import { GENERATORS } from '../generators/index.js';
import { NUTRILLIUM_IDS, UNSTABLE_IDS } from '../nutrillium/behaviors.js';
import { rootSeed } from '../seed/index.js';
import { landscapeOf } from './galaxy-landscape.js';
import {
  edgeness,
  PROCESS_VARIANTS,
  refine,
  STEPS,
  type RefiningLandscape,
  type Settings,
} from './landscape.js';

function landscapeFor(text: string): RefiningLandscape {
  const found = GENERATORS.generatorFor(1);
  if (!found.ok) throw new Error(found.error.message);
  return found.generator.refining.landscape(rootSeed(text));
}

const ALL: Settings[] = [];
for (let temperature = 1; temperature <= STEPS; temperature += 1)
  for (let fieldStrength = 1; fieldStrength <= STEPS; fieldStrength += 1)
    for (let gravityGradient = 1; gravityGradient <= STEPS; gravityGradient += 1)
      ALL.push({ temperature, fieldStrength, gravityGradient });

const shareOf = (landscape: RefiningLandscape, s: Settings, behavior: string) =>
  refine(landscape, s, 40, 'standard').spectrum.find((l) => l.behavior === behavior)?.share ?? 0;

describe('the refining landscape (0060 40a, R1, R2)', () => {
  it('is the same for a galaxy every time and differs between galaxies', () => {
    expect(landscapeFor('landscape-a')).toEqual(landscapeFor('landscape-a'));
    expect(landscapeFor('landscape-a')).not.toEqual(landscapeFor('landscape-b'));
    expect(ALL).toHaveLength(343);
  });

  it('gives every behavior peaks, each stable behavior’s of different variants', () => {
    const { peaks } = landscapeFor('landscape-peaks');
    for (const behavior of NUTRILLIUM_IDS) {
      expect(
        peaks.some((p) => p.behavior === behavior),
        behavior,
      ).toBe(true);
    }
    for (const behavior of ['nt-7', 'nt-8', 'nt-9']) {
      const variants = peaks.filter((p) => p.behavior === behavior).map((p) => p.variant);
      expect(new Set(variants).size, behavior).toBe(variants.length);
      expect(variants.length).toBeGreaterThanOrEqual(2);
      for (const v of variants) expect(PROCESS_VARIANTS).toContain(v);
    }
    // The unstable behaviors sit at the edges; dirty peaks throw off an unstable byproduct.
    for (const p of peaks.filter((x) => (UNSTABLE_IDS as readonly string[]).includes(x.behavior))) {
      expect(edgeness(p.at)).toBeGreaterThan(0);
    }
    for (const p of peaks.filter((x) => x.variant === 'dirty' && x.byproduct !== null)) {
      expect(UNSTABLE_IDS).toContain(p.byproduct);
    }
  });

  it('has broad NT-7 and NT-8 peaks and narrow NT-9 ones', () => {
    for (const seed of ['broad-a', 'broad-b', 'broad-c']) {
      const landscape = landscapeFor(seed);
      const good = (behavior: string) =>
        ALL.filter((s) => shareOf(landscape, s, behavior) >= 0.4).length;
      expect(good('nt-7'), seed).toBeGreaterThan(3 * good('nt-9'));
      expect(good('nt-8'), seed).toBeGreaterThan(3 * good('nt-9'));
      expect(good('nt-9'), seed).toBeGreaterThan(0);
    }
  });
});

describe('refine (0060 40b, 40c, 40d)', () => {
  const landscape = landscapeFor('refine');
  const peak = (behavior: string) => {
    const found = landscape.peaks.find((p) => p.behavior === behavior && p.variant !== 'fast');
    if (found === undefined) throw new Error(`no ${behavior} peak`);
    return found;
  };

  it('makes about 1 kg per 5, 10 and 40 kg of standard ore at a good NT-7, NT-8 and NT-9 peak', () => {
    for (const [behavior, ore] of [
      ['nt-7', 5],
      ['nt-8', 10],
      ['nt-9', 40],
    ] as const) {
      const out = refine(landscape, peak(behavior).at, ore * 10, 'standard');
      const kg = out.spectrum.find((l) => l.behavior === behavior)?.kg ?? 0;
      expect(kg, behavior).toBeGreaterThan(6);
      expect(kg, behavior).toBeLessThan(14);
      expect(out.peak?.behavior).toBe(behavior);
    }
  });

  it('needs more ore for poorer grades: residual about 3× standard', () => {
    const at = peak('nt-9').at;
    const kg = (grade: 'residual' | 'poor' | 'standard' | 'rich') =>
      refine(landscape, at, 120, grade).spectrum.find((l) => l.behavior === 'nt-9')?.kg ?? 0;
    expect(kg('standard') / kg('residual')).toBeCloseTo(3, 2);
    expect(kg('rich')).toBeGreaterThan(kg('standard'));
    expect(kg('poor')).toBeLessThan(kg('standard'));
  });

  it('returns a full spectrum whose shares sum to 1, in behavior order', () => {
    for (const s of ALL.filter((_, i) => i % 17 === 0)) {
      const out = refine(landscape, s, 4, 'standard');
      expect(out.spectrum.map((l) => l.behavior)).toEqual([...NUTRILLIUM_IDS]);
      expect(out.spectrum.reduce((a, l) => a + l.share, 0)).toBeCloseTo(1, 3);
      expect(out.edgeness).toBe(edgeness(s));
    }
  });

  it('times runs by the peak’s variant and spills byproducts from dirty peaks', () => {
    const fast = landscape.peaks.find((p) => p.variant === 'fast');
    if (fast !== undefined)
      expect(refine(landscape, fast.at, 10, 'standard').timeFactor).toBeLessThan(1);
    const dirty = landscape.peaks.find((p) => p.variant === 'dirty' && p.byproduct !== null);
    if (dirty !== undefined && dirty.byproduct !== null) {
      const out = refine(landscape, dirty.at, 10, 'standard');
      const spill = out.spectrum.find((l) => l.behavior === dirty.byproduct)?.share ?? 0;
      expect(spill).toBeGreaterThan(0.1);
    }
  });
});

describe('landscapeOf', () => {
  it('gives a galaxy the landscape its generator version makes, every time', () => {
    const state = { seed: rootSeed('landscape-of'), generatorVersion: 1 } as const;
    expect(landscapeOf(state)).toEqual(landscapeFor('landscape-of'));
    expect(landscapeOf(state)).toBe(landscapeOf(state));
  });
});
