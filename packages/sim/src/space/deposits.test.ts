import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import { tuning } from '../tuning/index.js';
import {
  allBodies,
  generateBodyDeposits,
  generateBodyPhysics,
  generateBodyRegions,
  generatePlanetarySystem,
  generateSystemDeposits,
  generateSystemStars,
  MATERIAL_IDS,
  MATERIAL_RULES,
  NOT_GENERATED,
  NUTRILLIUM_ORE,
  RARITY_ZONES,
  rarityZoneFor,
  residualHostFor,
  WATER_TERRAINS,
  type BodyDetail,
  type BodyPhysics,
  type Deposit,
  type PlanetarySystem,
  type SystemStars,
} from './index.js';

const tools = GENERATOR_V1;
const N = 600;
/** One distance inside each Rarity Zone. */
const DISTANCES = [0, 500, 1200, 3000] as const;

interface Sys {
  readonly seed: ReturnType<typeof tools.seeds.root>;
  readonly stars: SystemStars;
  readonly system: PlanetarySystem;
  readonly physics: Map<string, BodyPhysics>;
  /** Details by zone index. */
  readonly byZone: Map<string, BodyDetail>[];
}
const SYSTEMS: Sys[] = [];
for (let i = 0; i < N; i++) {
  const seed = tools.seeds.root(`system-${i}`);
  const stars = generateSystemStars(seed, tools);
  const system = generatePlanetarySystem(seed, tools, stars);
  const physics = generateBodyPhysics(seed, tools, stars, system);
  const byZone = DISTANCES.map((d) =>
    generateSystemDeposits(seed, tools, stars, system, physics, d),
  );
  SYSTEMS.push({ seed, stars, system, physics, byZone });
}
const depositsIn = (zone: number): Deposit[] =>
  SYSTEMS.flatMap((s) => [...(s.byZone[zone]?.values() ?? [])].flatMap((d) => d.deposits));
const key = (bodyId: string, d: Deposit) =>
  `${bodyId}|${d.material}|${JSON.stringify(d.place)}|${d.grade === 'residual' ? 'residual' : ''}`;
const GRADE_ORDER = ['residual', 'poor', 'standard', 'rich'];

describe('deposits (AR-0074)', () => {
  it('places zones by distance from the nearest start', () => {
    expect(DISTANCES.map(rarityZoneFor)).toEqual([...RARITY_ZONES]);
  });

  it('covers the master list: 37 generated materials plus 6 from life and salvage make 43', () => {
    expect(new Set(MATERIAL_IDS).size).toBe(MATERIAL_IDS.length);
    expect(MATERIAL_IDS.length + NOT_GENERATED.length).toBe(43);
    const seen = new Set(depositsIn(3).map((d) => d.material));
    const missing = MATERIAL_IDS.filter((m) => !seen.has(m));
    expect(missing).toEqual([]);
    expect(seen.has(NUTRILLIUM_ORE)).toBe(true);
  });

  it('is deterministic and matches the stored fixture', () => {
    const s = SYSTEMS[3];
    if (!s) throw new Error('no system');
    const again = generateSystemDeposits(s.seed, tools, s.stars, s.system, s.physics, 500);
    expect(again).toEqual(s.byZone[1]);
    const summary = [...again].map(([id, d]) => [
      id,
      d.deposits.map(
        (x) =>
          `${x.id} ${x.material} ${x.place.kind === 'region' ? x.place.regionId : x.place.kind === 'layer' ? x.place.layerId : x.place.kind} ${Math.round(x.amount)}${x.grade ? ` ${x.grade}` : ''}`,
      ),
    ]);
    expect(summary).toMatchSnapshot();
  });

  it('only places deposits where physics allows', () => {
    const problems: string[] = [];
    const rules = new Map(MATERIAL_RULES.map((r) => [r.id, r]));
    for (const s of SYSTEMS) {
      const details = s.byZone[3];
      if (!details) continue;
      for (const body of allBodies(s.system)) {
        const detail = details.get(body.id);
        const physics = s.physics.get(body.id);
        if (!detail || !physics) {
          problems.push(`${body.id}: missing`);
          continue;
        }
        for (const d of detail.deposits) {
          const region =
            d.place.kind === 'region'
              ? (detail.regions.regions.find(
                  (r) => r.id === (d.place as { regionId: string }).regionId,
                ) ?? null)
              : null;
          const layer =
            d.place.kind === 'layer'
              ? (detail.regions.atmosphereLayers.find(
                  (l) => l.id === (d.place as { layerId: string }).layerId,
                ) ?? null)
              : null;
          if (d.place.kind === 'region' && !region) problems.push(`${body.id}/${d.id}: no region`);
          if (d.place.kind === 'layer' && !layer) problems.push(`${body.id}/${d.id}: no layer`);
          if (!(d.amount > 0) || !(d.richness > 0)) problems.push(`${body.id}/${d.id}: amount`);
          if (d.material === NUTRILLIUM_ORE) {
            if (d.grade === null) problems.push(`${body.id}/${d.id}: ore without grade`);
            if (d.place.kind === 'layer' || d.place.kind === 'atmosphere') {
              problems.push(`${body.id}/${d.id}: ore in the air`);
            }
            if (region && WATER_TERRAINS.has(region.terrain)) {
              problems.push(`${body.id}/${d.id}: ore under water`);
            }
            continue;
          }
          if (d.grade !== null) problems.push(`${body.id}/${d.id}: graded ${d.material}`);
          const rule = rules.get(d.material);
          const ctx = { stars: s.stars, body, physics, region, layer, place: d.place };
          if (!rule?.occurs(ctx)) problems.push(`${body.id}/${d.id}: ${d.material} not allowed`);
        }
        const giant = body.type === 'gas-giant' || body.type === 'ice-giant';
        if (giant && detail.deposits.some((d) => d.place.kind !== 'layer')) {
          problems.push(`${body.id}: giant deposit outside its layers`);
        }
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it('makes rare materials more likely and richer with distance, never moving a deposit', () => {
    const rarity = new Map(MATERIAL_RULES.map((r) => [r.id, r.rarity]));
    const rareCount = (zone: number) =>
      depositsIn(zone).filter((d) => {
        const r = rarity.get(d.material);
        return r === 'rare' || r === 'very-rare';
      }).length;
    const counts = [0, 1, 2, 3].map(rareCount);
    expect(counts[1]).toBeGreaterThan(counts[0] ?? 0);
    expect(counts[2]).toBeGreaterThan(counts[1] ?? 0);
    expect(counts[3]).toBeGreaterThan(counts[2] ?? 0);
    expect(counts[3]).toBeGreaterThan(3 * (counts[0] ?? 0));

    const graded = (zone: number) =>
      depositsIn(zone).filter((d) => d.material === NUTRILLIUM_ORE && d.grade !== 'residual');
    expect(graded(3).length).toBeGreaterThan(2 * graded(0).length);
    const richShare = (zone: number) =>
      graded(zone).filter((d) => d.grade === 'rich').length / graded(zone).length;
    expect(richShare(3)).toBeGreaterThan(richShare(0));

    const meanRichness = (zone: number) => {
      const all = depositsIn(zone);
      return all.reduce((s, d) => s + d.richness, 0) / all.length;
    };
    expect(meanRichness(3)).toBeGreaterThan(meanRichness(0));

    // Nearer zones' deposits are a subset of farther zones' (same place and material); grades only improve.
    const problems: string[] = [];
    for (const s of SYSTEMS) {
      for (let z = 0; z < 3; z++) {
        const near = s.byZone[z];
        const far = s.byZone[z + 1];
        if (!near || !far) continue;
        for (const [bodyId, detail] of near) {
          const farByKey = new Map(
            (far.get(bodyId)?.deposits ?? []).map((d) => [key(bodyId, d), d] as const),
          );
          for (const d of detail.deposits) {
            const there = farByKey.get(key(bodyId, d));
            if (!there) problems.push(`${bodyId} ${d.material} z${z}`);
            else if (GRADE_ORDER.indexOf(there.grade ?? '') < GRADE_ORDER.indexOf(d.grade ?? '')) {
              problems.push(`${bodyId} ${d.material} grade worse farther out`);
            }
          }
        }
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
  }, 60_000);

  it('keeps residual Nutrillium ore in every system, enough for the stranding worst case', () => {
    const [min] = tuning.generation.nutrillium.value.residual;
    expect(min).toBeGreaterThanOrEqual(180);
    const problems: string[] = [];
    // Exactly one residual deposit per system in the full sample.
    for (const [i, s] of SYSTEMS.entries()) {
      const details = s.byZone[0];
      const residual = [...(details?.values() ?? [])]
        .flatMap((d) => d.deposits)
        .filter((d) => d.grade === 'residual');
      if (residual.length !== 1) problems.push(`system-${i}: ${residual.length} residual deposits`);
    }
    // And many more systems, generating only the host body.
    for (let i = 0; i < 2500; i++) {
      const seed = tools.seeds.root(`residual-${i}`);
      const stars = generateSystemStars(seed, tools);
      const system = generatePlanetarySystem(seed, tools, stars);
      const host = residualHostFor(seed, tools, system);
      const body = allBodies(system).find((b) => b.id === host);
      const physics = generateBodyPhysics(seed, tools, stars, system).get(host);
      if (!body || !physics) {
        problems.push(`residual-${i}: no host`);
        continue;
      }
      const deposits = generateBodyDeposits(seed, tools, {
        stars,
        system,
        body,
        physics,
        regions: generateBodyRegions(seed, tools, body, physics),
        distanceToStart: 0,
      });
      const residual = deposits.filter((d) => d.grade === 'residual');
      if (residual.length !== 1 || (residual[0]?.amount ?? 0) < min) {
        problems.push(`residual-${i}: ${residual.map((d) => d.amount).join()}`);
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
  }, 60_000);
});
