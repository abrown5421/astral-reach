import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import { tuning } from '../tuning/index.js';
import {
  arrivalGuarantees,
  arrivalProblems,
  atLeast,
  candidateFor,
  createStarField,
  distance,
  generateGalaxyShape,
  generateStartingRegions,
  STARTING_REGION_COUNT,
  type StartingRegion,
} from './index.js';

const tools = GENERATOR_V1;
const SEEDS = ['starts-a', 'starts-b', 'starts-c', 'starts-d'];
const galaxies = SEEDS.map((label) => {
  const seed = tools.seeds.root(label);
  const shape = generateGalaxyShape(seed, tools);
  const field = createStarField(seed, tools, shape);
  return { seed, shape, field, regions: generateStartingRegions(seed, tools, shape, field) };
});

describe('starting regions (AR-0076)', () => {
  it('gives 25 regions, indexed 1–25, at the shape’s spaced centers', () => {
    for (const { shape, regions } of galaxies) {
      expect(regions.map((r) => r.index)).toEqual(
        Array.from({ length: STARTING_REGION_COUNT }, (_, i) => i + 1),
      );
      expect(regions.map((r) => r.center)).toEqual(shape.startCenters);
      for (const a of regions) {
        for (const b of regions) {
          if (a !== b) {
            expect(distance(a.center, b.center)).toBeGreaterThanOrEqual(
              shape.params.startMinSpacing,
            );
          }
        }
      }
    }
  }, 60_000);

  it('picks an arrival system near each center that passes every check', () => {
    const [maxRadius] = tuning.generation.arrivalSearchRadius.value.slice(-1);
    const range = tuning.generation.stageOneRange.value;
    const problems: string[] = [];
    for (const { seed, field, regions } of galaxies) {
      const ids = new Set(regions.map((r) => r.arrivalSystemId));
      if (ids.size !== regions.length) problems.push('two regions share an arrival system');
      for (const region of regions) {
        const where = `region ${String(region.index)}`;
        const system = field
          .systemsWithin(region.center, maxRadius ?? 0)
          .find((s) => s.id === region.arrivalSystemId);
        if (!system) {
          problems.push(`${where}: arrival system not near the center`);
          continue;
        }
        const candidate = candidateFor(seed, tools, field, system);
        problems.push(...arrivalProblems(candidate).map((p) => `${where}: ${p}`));
        const all = [candidate.arrival, ...candidate.nearby];
        const home = all.find((d) => d.system.id === region.homeCandidate.systemId);
        const tier = home?.physics.get(region.homeCandidate.bodyId)?.habitability;
        if (!home || !tier || !atLeast(tier, 'habitable'))
          problems.push(`${where}: home candidate`);
        else if (distance(home.system.position, system.position) > range) {
          problems.push(`${where}: home candidate out of range`);
        }
        const nearest = candidate.nearby[0];
        if (nearest?.system.id !== region.nearestSystemId) problems.push(`${where}: nearest`);
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
  }, 60_000);

  it('honors extra checks from the arrival guarantees', () => {
    const { seed, shape, field, regions } = galaxies[0] ?? {};
    if (!seed || !shape || !field || !regions) throw new Error('no galaxy');
    const first = regions[0]?.arrivalSystemId;
    const guarantees = arrivalGuarantees(tools, shape);
    const stricter = generateStartingRegions(seed, tools, shape, field, (candidate) =>
      candidate.arrival.system.id === first ? ['refused for the test'] : guarantees(candidate),
    );
    expect(stricter[0]?.arrivalSystemId).not.toBe(first);
    expect(stricter.slice(1)).toEqual(regions.slice(1));
  }, 60_000);

  it('is deterministic and matches the stored fixture', () => {
    const { seed, shape, field, regions } = galaxies[0] ?? {};
    if (!seed || !shape || !field || !regions) throw new Error('no galaxy');
    expect(generateStartingRegions(seed, tools, shape, field)).toEqual(regions);
    const summary = (r: StartingRegion) =>
      `${String(r.index)} ${r.arrivalSystemId} home ${r.homeCandidate.systemId}/${r.homeCandidate.bodyId}`;
    expect(regions.map(summary)).toMatchSnapshot();
  }, 60_000);
});
