import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import {
  colorForTemperature,
  createStarField,
  generateGalaxyShape,
  generateSystemStars,
  habitableZoneFor,
  MAIN_SEQUENCE_CLASSES,
  mainSequenceBrightness,
  mainSequenceRadius,
  STAR_CLASSES,
  starParamsFromTuning,
  systemSeedFor,
  temperatureFrom,
  type Star,
  type SystemStars,
} from './index.js';

const tools = GENERATOR_V1;
const params = starParamsFromTuning();
const N = 20_000;
const SYSTEMS: SystemStars[] = Array.from({ length: N }, (_, i) =>
  generateSystemStars(tools.seeds.root(`system-${i}`), tools),
);
const ALL_STARS: Star[] = SYSTEMS.flatMap((s) => [s.primary, ...s.companions]);

/** True when an observed share is within four standard errors (plus a little slack) of a target. */
function near(observed: number, target: number, n: number) {
  return Math.abs(observed - target) <= 4 * Math.sqrt((target * (1 - target)) / n) + 0.002;
}
const share = (count: number) => count / N;
const close = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));

describe('stars (AR-0070)', () => {
  it('draws main-star classes in the tuned proportions, mostly small cool stars', () => {
    const total = STAR_CLASSES.reduce((sum, c) => sum + params.classes[c].weight, 0);
    for (const starClass of STAR_CLASSES) {
      const observed = share(SYSTEMS.filter((s) => s.primary.starClass === starClass).length);
      const target = params.classes[starClass].weight / total;
      expect(near(observed, target, N), `${starClass}: ${observed} vs ${target}`).toBe(true);
    }
    const redDwarfs = share(SYSTEMS.filter((s) => s.primary.starClass === 'red-dwarf').length);
    expect(redDwarfs).toBeGreaterThan(0.5);
  });

  it('keeps physical values consistent: brightness from mass and class', () => {
    // Problems are gathered and checked once: thousands of separate expects are slow on CI.
    const problems: string[] = [];
    const within = (value: number, [min, max]: readonly [number, number]) =>
      value >= min && value <= max;
    for (const star of ALL_STARS) {
      const ranges = params.classes[star.starClass];
      const at = `${star.starClass} ${star.mass}`;
      if (!within(star.mass, ranges.mass)) problems.push(`${at}: mass out of range`);
      if (!close(star.temperature, temperatureFrom(star.brightness, star.radius))) {
        problems.push(`${at}: temperature not from brightness and radius`);
      }
      if (star.color !== colorForTemperature(star.temperature)) problems.push(`${at}: color`);
      if (MAIN_SEQUENCE_CLASSES.includes(star.starClass)) {
        if (!close(star.brightness, mainSequenceBrightness(star.mass))) {
          problems.push(`${at}: brightness not from mass`);
        }
        if (!close(star.radius, mainSequenceRadius(star.mass))) {
          problems.push(`${at}: radius not from mass`);
        }
      } else {
        if (!within(star.radius, ranges.radius ?? [0, 0])) problems.push(`${at}: radius`);
        if (!within(star.temperature, ranges.temperature ?? [0, 0])) {
          problems.push(`${at}: temperature`);
        }
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
    // A Sun-like star matches the Sun.
    expect(mainSequenceBrightness(1)).toBe(1);
    expect(mainSequenceRadius(1)).toBe(1);
    expect(temperatureFrom(1, 1)).toBe(5772);
    // Heavier main-sequence classes are brighter, hotter and bluer.
    const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
    let last = { brightness: 0, temperature: 0 };
    for (const starClass of MAIN_SEQUENCE_CLASSES) {
      const stars = ALL_STARS.filter((s) => s.starClass === starClass);
      const now = {
        brightness: mean(stars.map((s) => s.brightness)),
        temperature: mean(stars.map((s) => s.temperature)),
      };
      expect(now.brightness).toBeGreaterThan(last.brightness);
      expect(now.temperature).toBeGreaterThan(last.temperature);
      last = now;
    }
    const colorOf = (starClass: string) =>
      new Set(ALL_STARS.filter((s) => s.starClass === starClass).map((s) => s.color));
    expect(colorOf('red-dwarf')).toEqual(new Set(['red']));
    expect(colorOf('orange-dwarf')).toEqual(new Set(['orange']));
    expect(colorOf('yellow-star')).toEqual(new Set(['yellow']));
    expect(colorOf('white-star')).toEqual(new Set(['white']));
    expect(colorOf('blue-white-star')).toEqual(new Set(['blue-white']));
    expect(colorOf('blue-star')).toEqual(new Set(['blue']));
    expect(colorOf('red-giant')).toEqual(new Set(['red', 'orange']));
    expect(colorOf('white-dwarf')).toEqual(new Set(['white', 'blue-white', 'blue']));
  });

  it('makes binaries and triples at their target rates', () => {
    const counts = [0, 0, 0];
    let closeCount = 0;
    for (const system of SYSTEMS) {
      counts[system.companions.length] = (counts[system.companions.length] ?? 0) + 1;
      const [second, third] = system.companions;
      if (second) {
        if (second.close) closeCount++;
        const [min, max] = second.close
          ? params.closeCompanionSeparation
          : params.wideCompanionSeparation;
        expect(second.separation).toBeGreaterThanOrEqual(min);
        expect(second.separation).toBeLessThanOrEqual(max);
        if (MAIN_SEQUENCE_CLASSES.includes(system.primary.starClass)) {
          expect(second.mass).toBeLessThanOrEqual(system.primary.mass);
          expect(MAIN_SEQUENCE_CLASSES).toContain(second.starClass);
        }
      }
      if (third) {
        expect(third.close).toBe(false);
        expect(third.separation).toBeGreaterThanOrEqual((second?.separation ?? 0) * 5);
      }
    }
    expect(near(share(counts[1] ?? 0), params.binaryChance, N)).toBe(true);
    expect(near(share(counts[2] ?? 0), params.tripleChance, N)).toBe(true);
    const withCompanion = (counts[1] ?? 0) + (counts[2] ?? 0);
    expect(near(closeCount / withCompanion, params.closeCompanionChance, withCompanion)).toBe(true);
  });

  it('makes rare objects in small numbers, with flags later systems can use', () => {
    for (const rare of ['red-giant', 'white-dwarf', 'pulsar'] as const) {
      const count = SYSTEMS.filter((s) => s.primary.starClass === rare).length;
      expect(count).toBeGreaterThan(0);
      expect(share(count)).toBeLessThan(0.06);
    }
    const wrongFlags = ALL_STARS.filter(
      (star) =>
        star.highRadiation !== (star.starClass === 'blue-star' || star.starClass === 'pulsar') ||
        star.stellarRemnant !== (star.starClass === 'white-dwarf' || star.starClass === 'pulsar') ||
        (star.flares && star.starClass !== 'red-dwarf'),
    );
    expect(wrongFlags).toEqual([]);
    const redDwarfs = ALL_STARS.filter((s) => s.starClass === 'red-dwarf');
    const flaring = redDwarfs.filter((s) => s.flares).length / redDwarfs.length;
    expect(near(flaring, params.flareStarChance, redDwarfs.length)).toBe(true);
  });

  it('computes the habitable zone from the brightness the planets receive', () => {
    const sun = habitableZoneFor(1);
    expect(sun.inner).toBeCloseTo(0.953, 3);
    expect(sun.outer).toBeCloseTo(1.667, 3);
    for (const system of SYSTEMS.slice(0, 2000)) {
      const central =
        system.primary.brightness +
        system.companions.filter((c) => c.close).reduce((sum, c) => sum + c.brightness, 0);
      expect(close(system.centralBrightness, central)).toBe(true);
      expect(system.habitableZone).toEqual(habitableZoneFor(central));
      expect(system.habitableZone.inner).toBeLessThan(system.habitableZone.outer);
    }
  });

  it('is the same for the same seed and differs between seeds', () => {
    const seed = tools.seeds.root('system-7');
    expect(generateSystemStars(seed, tools)).toEqual(generateSystemStars(seed, tools));
    expect(SYSTEMS[7]).toEqual(generateSystemStars(seed, tools));
    expect(SYSTEMS[7]).not.toEqual(SYSTEMS[8]);
  });
});

describe('stars regression (AR-0070)', () => {
  it('produces known output for known systems', () => {
    const galaxySeed = tools.seeds.root('astral-reach');
    const field = createStarField(galaxySeed, tools, generateGalaxyShape(galaxySeed, tools));
    const round = (n: number) => Number(n.toPrecision(4));
    const summary = (stars: SystemStars) => ({
      primary: [
        stars.primary.starClass,
        round(stars.primary.mass),
        round(stars.primary.brightness),
        round(stars.primary.temperature),
        stars.primary.color,
      ],
      companions: stars.companions.map((c) => [c.starClass, round(c.separation), c.close]),
      habitableZone: [round(stars.habitableZone.inner), round(stars.habitableZone.outer)],
    });
    const systems = field.systemsWithin({ x: 0, y: 0 }, 25).slice(0, 4);
    expect(
      systems.map((system) => [
        system.id,
        summary(generateSystemStars(systemSeedFor(galaxySeed, tools, system), tools)),
      ]),
    ).toMatchInlineSnapshot(`
      [
        [
          "s-5-6:19-0:11",
          {
            "companions": [
              [
                "red-dwarf",
                75.48,
                false,
              ],
            ],
            "habitableZone": [
              0.1906,
              0.3331,
            ],
            "primary": [
              "red-dwarf",
              0.4471,
              0.03994,
              3561,
              "red",
            ],
          },
        ],
        [
          "s-6-6:0-0:1",
          {
            "companions": [],
            "habitableZone": [
              0.02929,
              0.05121,
            ],
            "primary": [
              "white-dwarf",
              0.972,
              0.000944,
              7192,
              "white",
            ],
          },
        ],
        [
          "s-6-6:0-0:5",
          {
            "companions": [
              [
                "red-dwarf",
                31.26,
                false,
              ],
            ],
            "habitableZone": [
              0.03337,
              0.05833,
            ],
            "primary": [
              "red-dwarf",
              0.1027,
              0.001225,
              2684,
              "red",
            ],
          },
        ],
        [
          "s-5-6:19-0:0",
          {
            "companions": [],
            "habitableZone": [
              0.1002,
              0.1751,
            ],
            "primary": [
              "red-dwarf",
              0.267,
              0.01103,
              3173,
              "red",
            ],
          },
        ],
      ]
    `);
  });
});
