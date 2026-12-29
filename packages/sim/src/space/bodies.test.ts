import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import { gameYears } from '../time/index.js';
import {
  allBodies,
  bodyParamsFromTuning,
  bodySeedFor,
  createStarField,
  generateGalaxyShape,
  generatePlanetarySystem,
  generateSystemStars,
  giantRadius,
  orbitalPeriodFor,
  PLANET_TYPES,
  solidMass,
  systemSeedFor,
  type Body,
  type BodyType,
  type OrbitZone,
  type PlanetarySystem,
  type SystemStars,
} from './index.js';

const tools = GENERATOR_V1;
const params = bodyParamsFromTuning();
const N = 3000;
const GENERATED: {
  seed: ReturnType<typeof tools.seeds.root>;
  stars: SystemStars;
  system: PlanetarySystem;
}[] = Array.from({ length: N }, (_, i) => {
  const seed = tools.seeds.root(`system-${i}`);
  const stars = generateSystemStars(seed, tools);
  return { seed, stars, system: generatePlanetarySystem(seed, tools, stars) };
});
const TOP: Body[] = GENERATED.flatMap((g) => g.system.bodies);
const ALL: Body[] = GENERATED.flatMap((g) => allBodies(g.system));

const isGiant = (type: BodyType) => type === 'gas-giant' || type === 'ice-giant';

describe('planetary systems (AR-0071)', () => {
  it('gives every system a valid list of bodies in orbit order', () => {
    // Problems are gathered and checked once: thousands of separate expects are slow on CI.
    const problems: string[] = [];
    const check = (ok: boolean, what: string) => {
      if (!ok) problems.push(what);
    };
    for (const { system } of GENERATED) {
      const all = allBodies(system);
      check(new Set(all.map((b) => b.id)).size === all.length, 'duplicate IDs');
      check(
        system.bodies.filter((b) => b.type !== 'comet').length <= params.maxPlanets,
        'too many planets',
      );
      let last = 0;
      for (const body of system.bodies) {
        const at = `${body.id} (${body.type})`;
        check(body.orbit > last, `${at}: out of orbit order`);
        last = body.orbit;
        check(body.parentId === null, `${at}: has a parent`);
        check(body.orbitalPeriod > 0 && body.mass > 0, `${at}: no period or mass`);
        check(
          body.type === 'asteroid-belt' ? body.radius === 0 : body.radius > 0,
          `${at}: bad radius`,
        );
        if (body.type === 'comet') {
          check(/^c\d+$/.test(body.id), `${at}: bad comet ID`);
        } else {
          check(/^b\d+$/.test(body.id), `${at}: bad ID`);
          check(
            body.orbit >= system.innerEdge && body.orbit <= system.outerEdge,
            `${at}: outside the orbit edges`,
          );
        }
        let moonOrbit = 0;
        for (const moon of body.moons) {
          check(moon.parentId === body.id, `${moon.id}: wrong parent`);
          check(new RegExp(`^${body.id}-m\\d+$`).test(moon.id), `${moon.id}: bad moon ID`);
          check(moon.orbit > moonOrbit, `${moon.id}: out of orbit order`);
          moonOrbit = moon.orbit;
          check(moon.mass < body.mass, `${moon.id}: heavier than its planet`);
          check(moon.moons.length === 0, `${moon.id}: has moons`);
        }
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it('shapes type odds by distance: rocky inside, giants and ice outside', () => {
    const shareIn = (zone: OrbitZone, match: (t: BodyType) => boolean) => {
      const inZone = TOP.filter((b) => b.zone === zone && b.type !== 'comet');
      return inZone.filter((b) => match(b.type)).length / inZone.length;
    };
    const giants = (zone: OrbitZone) => shareIn(zone, isGiant);
    const rocky = (zone: OrbitZone) => shareIn(zone, (t) => t === 'rocky' || t === 'super-earth');
    const ice = (zone: OrbitZone) => shareIn(zone, (t) => t === 'ice' || t === 'ice-giant');
    expect(giants('cold')).toBeGreaterThan(giants('temperate'));
    expect(giants('temperate')).toBeGreaterThan(giants('hot'));
    expect(rocky('hot')).toBeGreaterThan(rocky('temperate'));
    expect(rocky('temperate')).toBeGreaterThan(rocky('cold'));
    expect(ice('cold')).toBeGreaterThan(ice('hot'));
    // Each zone's mix matches its tuned weights.
    for (const zone of ['hot', 'temperate', 'cold'] as const) {
      const weights = params.typeWeights[zone];
      const total = Object.values(weights).reduce((a, b) => a + b, 0);
      const inZone = TOP.filter((b) => b.zone === zone && b.type !== 'comet');
      for (const [type, weight] of Object.entries(weights)) {
        const observed = inZone.filter((b) => b.type === type).length / inZone.length;
        const target = weight / total;
        const tolerance = 4 * Math.sqrt((target * (1 - target)) / inZone.length) + 0.002;
        expect(Math.abs(observed - target), `${zone} ${type}`).toBeLessThanOrEqual(tolerance);
      }
    }
  });

  it('gives giants more moons, and rings where fitting', () => {
    const meanMoons = (match: (t: BodyType) => boolean) => {
      const planets = TOP.filter((b) => match(b.type));
      return planets.reduce((sum, b) => sum + b.moons.length, 0) / planets.length;
    };
    expect(meanMoons(isGiant)).toBeGreaterThan(
      2 * meanMoons((t) => t === 'rocky' || t === 'super-earth'),
    );
    for (const body of TOP.filter((b) => b.type === 'gas-giant')) {
      expect(body.moons.length).toBeGreaterThanOrEqual(params.moonCount['gas-giant'][0]);
    }
    for (const body of TOP.filter((b) => b.type === 'asteroid-belt' || b.type === 'comet')) {
      expect(body.moons).toEqual([]);
      expect(body.rings).toBe(false);
    }
    const ringShare = (type: BodyType) => {
      const of = TOP.filter((b) => b.type === type);
      return of.filter((b) => b.rings).length / of.length;
    };
    expect(ringShare('gas-giant')).toBeGreaterThan(0.4);
    expect(ringShare('rocky')).toBeLessThan(0.1);
  });

  it('knows the large planets on arrival; moons, belts and small bodies need scanning (0054 8a)', () => {
    const wrong = ALL.filter(
      (body) =>
        body.knownOnArrival !==
        (body.parentId === null &&
          PLANET_TYPES.includes(body.type) &&
          body.radius >= params.knownOnArrivalMinRadius),
    );
    expect(wrong).toEqual([]);
    expect(ALL.some((b) => b.knownOnArrival)).toBe(true);
    expect(
      ALL.some((b) => b.parentId === null && PLANET_TYPES.includes(b.type) && !b.knownOnArrival),
    ).toBe(true);
  });

  it('allows empty systems, but rarely', () => {
    const empty =
      GENERATED.filter(({ system }) => system.bodies.every((b) => b.type === 'comet')).length / N;
    expect(empty).toBeGreaterThan(0);
    expect(empty).toBeLessThan(0.06);
    // An empty system still keeps a lone comet, so residual ore has somewhere to be (0022).
    expect(GENERATED.every(({ system }) => system.bodies.length > 0)).toBe(true);
    const mean = TOP.filter((b) => b.type !== 'comet').length / N;
    expect(mean).toBeGreaterThan(4);
    expect(mean).toBeLessThan(params.maxPlanets);
  });

  it('keeps orbits clear of the stars and of companions', () => {
    for (const { stars, system } of GENERATED) {
      const close = stars.companions.find((c) => c.close);
      const wide = stars.companions.find((c) => !c.close);
      if (close) expect(system.innerEdge).toBeGreaterThanOrEqual(3 * close.separation);
      if (wide) expect(system.outerEdge).toBeLessThanOrEqual(wide.separation / 3);
      expect(system.innerEdge).toBeGreaterThan(stars.primary.radius * 0.00465);
    }
  });

  it('follows simplified real physics', () => {
    expect(orbitalPeriodFor(1, 1)).toBe(gameYears(1));
    expect(orbitalPeriodFor(4, 1)).toBe(gameYears(8));
    expect(solidMass('rocky', 1)).toBe(1);
    expect(giantRadius('gas-giant', 318)).toBeCloseTo(11.2, 5);
    expect(() => solidMass('gas-giant', 1)).toThrow();
    // Farther orbits take longer.
    for (const { system } of GENERATED.slice(0, 500)) {
      for (let i = 1; i < system.bodies.length; i++) {
        expect(system.bodies[i]?.orbitalPeriod ?? 0).toBeGreaterThan(
          system.bodies[i - 1]?.orbitalPeriod ?? 0,
        );
      }
    }
  });

  it('keeps IDs and seeds stable', () => {
    const picked = GENERATED[11];
    if (!picked) throw new Error('no system');
    const { seed, stars, system } = picked;
    expect(generatePlanetarySystem(seed, tools, stars)).toEqual(system);
    const ids = allBodies(system).map((b) => b.id);
    const seeds = new Set(ids.map((id) => bodySeedFor(seed, tools, id).join(',')));
    expect(seeds.size).toBe(ids.length);
    expect(bodySeedFor(seed, tools, 'b1')).toEqual(tools.seeds.body(seed, 'b1'));
  });
});

describe('planetary systems regression (AR-0071)', () => {
  it('produces known output for known systems', () => {
    const galaxySeed = tools.seeds.root('astral-reach');
    const field = createStarField(galaxySeed, tools, generateGalaxyShape(galaxySeed, tools));
    const round = (n: number) => Number(n.toPrecision(3));
    const system = field.systemsWithin({ x: 0, y: 0 }, 25)[0];
    if (!system) throw new Error('no system');
    const seed = systemSeedFor(galaxySeed, tools, system);
    const planets = generatePlanetarySystem(seed, tools, generateSystemStars(seed, tools));
    expect(
      planets.bodies.map((b) => [
        b.id,
        b.type,
        round(b.orbit),
        round(b.radius),
        b.moons.length,
        b.rings,
        b.knownOnArrival,
      ]),
    ).toMatchInlineSnapshot(`
      [
        [
          "b1",
          "rocky",
          0.02,
          1.19,
          1,
          false,
          true,
        ],
        [
          "b2",
          "rocky",
          0.0411,
          0.472,
          0,
          false,
          false,
        ],
        [
          "b3",
          "rocky",
          0.0805,
          0.748,
          0,
          false,
          true,
        ],
        [
          "b4",
          "super-earth",
          0.172,
          1.59,
          0,
          false,
          true,
        ],
        [
          "b5",
          "ice-giant",
          0.336,
          3.79,
          5,
          false,
          true,
        ],
        [
          "b6",
          "gas-giant",
          0.54,
          10,
          2,
          false,
          true,
        ],
        [
          "b7",
          "rocky",
          1.01,
          1.06,
          0,
          false,
          true,
        ],
        [
          "b8",
          "ice",
          1.61,
          0.371,
          1,
          false,
          false,
        ],
        [
          "b9",
          "ice-giant",
          3.03,
          4.2,
          4,
          true,
          true,
        ],
        [
          "b10",
          "ice-giant",
          6.11,
          4.87,
          5,
          true,
          true,
        ],
        [
          "b11",
          "ice",
          12.2,
          0.452,
          1,
          false,
          false,
        ],
        [
          "b12",
          "gas-giant",
          18.3,
          11.3,
          2,
          false,
          true,
        ],
        [
          "c1",
          "comet",
          30.6,
          0.00186,
          0,
          false,
          false,
        ],
      ]
    `);
  });
});
