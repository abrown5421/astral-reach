import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import {
  arrivalDeposits,
  arrivalFloors,
  arrivalGuarantees,
  arrivalShortfalls,
  createStarField,
  distanceToNearestStart,
  generateGalaxyShape,
  generateStartingRegions,
  generateSystemDetail,
  MATERIAL_RULES,
  NUTRILLIUM_ORE,
  WATER_TERRAINS,
  type StarField,
} from './index.js';

const tools = GENERATOR_V1;
const galaxies = ['arrival-a', 'arrival-b', 'arrival-c'].map((label) => {
  const seed = tools.seeds.root(label);
  const shape = generateGalaxyShape(seed, tools);
  const field = createStarField(seed, tools, shape);
  return { seed, shape, field, regions: generateStartingRegions(seed, tools, shape, field) };
});

const systemById = (field: StarField, center: { x: number; y: number }, id: string) => {
  const found = field.systemsWithin(center, 900).find((s) => s.id === id);
  if (!found) throw new Error(`no system ${id}`);
  return found;
};

describe('arrival guarantees (AR-0077)', () => {
  it('meets every guarantee in every arrival system, with top-ups that respect physics', () => {
    const problems: string[] = [];
    const rules = new Map(MATERIAL_RULES.map((r) => [r.id, r]));
    let topUps = 0;
    for (const { seed, shape, field, regions } of galaxies) {
      for (const region of regions) {
        const system = systemById(field, region.center, region.arrivalSystemId);
        const detail = generateSystemDetail(seed, tools, system);
        const result = arrivalDeposits(
          tools,
          detail,
          distanceToNearestStart(shape, system.position),
        );
        const where = `region ${String(region.index)}`;
        problems.push(...result.problems.map((p) => `${where}: ${p}`));
        problems.push(...arrivalShortfalls(result.bodies).map((p) => `${where}: ${p}`));
        topUps += result.topUps.length;
        for (const t of result.topUps) {
          const body = detail.planets.bodies
            .flatMap((b) => [b, ...b.moons])
            .find((b) => b.id === t.bodyId);
          const physics = detail.physics.get(t.bodyId);
          const regionsOf = result.bodies.get(t.bodyId)?.regions;
          const deposit = result.bodies.get(t.bodyId)?.deposits.find((d) => d.id === t.depositId);
          if (!body || !physics || !regionsOf || !deposit) {
            problems.push(`${where}: top-up ${t.depositId} missing`);
            continue;
          }
          if (deposit.amount !== t.to || t.to <= t.from) problems.push(`${where}: amounts`);
          if (deposit.place.kind === 'layer') problems.push(`${where}: unreachable top-up`);
          if (t.material === NUTRILLIUM_ORE) continue;
          const regionId = deposit.place.kind === 'region' ? deposit.place.regionId : null;
          const regionOf = regionsOf.regions.find((r) => r.id === regionId) ?? null;
          const ok = rules.get(t.material)?.occurs({
            stars: detail.stars,
            body,
            physics,
            region: regionOf,
            layer: null,
            place: deposit.place,
          });
          if (!ok) problems.push(`${where}: ${t.material} topped up where physics forbids it`);
          if (regionOf && WATER_TERRAINS.has(regionOf.terrain))
            problems.push(`${where}: underwater`);
        }
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
    expect(topUps).toBeGreaterThan(0);
  }, 120_000);

  it('sizes Nutrillium ore for the worst case', () => {
    // Residual-grade ore through the crude protocol (0062 92d): about 180 kg per 0.5 kg jump, plus
    // filling the containment chamber (1 kg NT-9) and an NT-8 restock.
    expect(arrivalFloors().get(NUTRILLIUM_ORE)).toBeGreaterThanOrEqual(180 + 360);
  });

  it('is deterministic', () => {
    const { seed, shape, field, regions } = galaxies[0] ?? {};
    const region = regions?.[0];
    if (!seed || !shape || !field || !region) throw new Error('no galaxy');
    const detail = generateSystemDetail(
      seed,
      tools,
      systemById(field, region.center, region.arrivalSystemId),
    );
    const d = distanceToNearestStart(shape, detail.system.position);
    expect(arrivalDeposits(tools, detail, d)).toEqual(arrivalDeposits(tools, detail, d));
    expect(arrivalDeposits(tools, detail, d).topUps).toMatchSnapshot();
  }, 60_000);

  it('refuses systems no top-up can fix, so the region moves on', () => {
    const { seed, shape, field } = galaxies[0] ?? {};
    if (!seed || !shape || !field) throw new Error('no galaxy');
    const check = arrivalGuarantees(tools, shape);
    let refused = 0;
    for (const system of field.systemsWithin(shape.startCenters[0] ?? { x: 0, y: 0 }, 60)) {
      const arrival = generateSystemDetail(seed, tools, system);
      if (check({ arrival, nearby: [] }).length > 0) refused++;
    }
    expect(refused).toBeGreaterThan(0);
  }, 60_000);
});
