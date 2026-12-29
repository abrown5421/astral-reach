import { describe, expect, it } from 'vitest';
import { CURRENT_GENERATOR_VERSION, GENERATORS } from '../generators/index.js';
import { arrivalDeposits, distanceToNearestStart, generateSystemDeposits } from './index.js';

declare const performance: { now(): number };

const result = GENERATORS.generatorFor(CURRENT_GENERATOR_VERSION);
if (!result.ok) throw new Error('no current generator');
const generator = result.generator;
const galaxy = generator.space.galaxy(generator.seeds.root('galaxy-generation'));

describe('generator version 1 (AR-0079)', () => {
  it('is the version new galaxies use, and bundles spatial generation', () => {
    expect(CURRENT_GENERATOR_VERSION).toBe(1);
    expect(galaxy.starts()).toHaveLength(25);
    expect(galaxy.sites().derelicts).toHaveLength(25);
  }, 60_000);

  it('tops up arrival systems and leaves others as generated', () => {
    const [region] = galaxy.starts();
    if (!region) throw new Error('no region');
    const arrival = galaxy.field
      .systemsWithin(region.center, 900)
      .find((s) => s.id === region.arrivalSystemId);
    const other = galaxy.field.nearest({ x: 0, y: 0 }, 1)[0];
    if (!arrival || !other) throw new Error('no systems');
    expect(galaxy.isArrival(arrival)).toBe(true);
    expect(galaxy.isArrival(other)).toBe(false);
    const d = (p: { x: number; y: number }) => distanceToNearestStart(galaxy.shape, p);
    expect(galaxy.bodies(arrival)).toEqual(
      arrivalDeposits(generator, galaxy.system(arrival), d(arrival.position)).bodies,
    );
    const detail = galaxy.system(other);
    expect(galaxy.bodies(other)).toEqual(
      generateSystemDeposits(
        detail.seed,
        generator,
        detail.stars,
        detail.planets,
        detail.physics,
        d(other.position),
      ),
    );
    expect(galaxy.designations(other).bodies.size).toBe(
      detail.planets.bodies.reduce((n, b) => n + 1 + b.moons.length, 0),
    );
  }, 60_000);

  it('generates one full system well within a request (the speed budget)', () => {
    // Measured locally at about 1–2 ms per system (bodies, physics, regions and deposits); CI
    // runners are several times slower, so the budget leaves a wide margin.
    const systems = galaxy.field.systemsWithin({ x: 2500, y: 0 }, 200).slice(0, 60);
    expect(systems.length).toBeGreaterThan(30);
    galaxy.starts(); // Generated once per galaxy, not per system.
    // eslint-disable-next-line no-restricted-properties -- timing the test itself, not game logic
    const start = performance.now();
    for (const system of systems) {
      galaxy.system(system);
      galaxy.bodies(system);
      galaxy.designations(system);
    }
    // eslint-disable-next-line no-restricted-properties -- timing the test itself, not game logic
    const perSystem = (performance.now() - start) / systems.length;
    expect(perSystem).toBeLessThan(100);
  }, 60_000);
});
