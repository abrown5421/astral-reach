import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import { tuning } from '../tuning/index.js';
import type { WorldTrait } from '../tuning/archetypes.js';
import { placeEnclaves } from './enclaves.js';
import { archetypeWeights, generateEnclaves, NUTRILLIUM_BY_TYPE } from './identity.js';
import { ENCLAVE_ARCHETYPES, ENCLAVE_TYPES, type Enclave } from './schemas.js';

const tools = GENERATOR_V1;
const table = tuning.life.archetypes.value;
const id = tuning.life.identity.value;
const GALAXIES = ['identity-1', 'identity-2', 'identity-3', 'identity-4'].map((text) => {
  const seed = tools.seeds.root(text);
  const galaxy = tools.space.galaxy(seed);
  const placements = placeEnclaves(seed, tools, galaxy);
  return {
    text,
    seed,
    galaxy,
    placements,
    enclaves: generateEnclaves(seed, tools, galaxy, placements),
  };
});
const ALL: Enclave[] = GALAXIES.flatMap((g) => g.enclaves);
const within = (n: number, [lo, hi]: readonly [number, number], slack = 0) =>
  n >= lo - slack - 1e-9 && n <= hi + slack + 1e-9;

describe('Enclave identity (AR-0086)', () => {
  it('gives every Enclave an archetype and traits within its ranges', () => {
    const problems: string[] = [];
    for (const e of ALL) {
      const c = e.civilization;
      const a = table[c.archetype];
      const t = ENCLAVE_TYPES.indexOf(c.type);
      const tech = id.technology[t] ?? [0, 100];
      if (!within(c.stability, a.stability)) problems.push(`${e.id}: stability`);
      if (!within(c.diplomaticDisposition, a.diplomacy)) problems.push(`${e.id}: diplomacy`);
      if (!within(c.technologyLevel, [tech[0] + a.technology[0], tech[1] + a.technology[1]])) {
        problems.push(`${e.id}: technology ${String(c.technologyLevel)}`);
      }
      if (c.nutrilliumKnowledge !== NUTRILLIUM_BY_TYPE[c.type])
        problems.push(`${e.id}: Nutrillium`);
      if (!a.governments.includes(c.government)) problems.push(`${e.id}: government`);
      const shares = e.cultures.reduce((s, x) => s + x.share, 0);
      if (Math.abs(shares - 100) > 0.01) problems.push(`${e.id}: culture shares ${String(shares)}`);
      for (const culture of e.cultures) {
        if (!within(culture.collectivism, a.collectivism, id.cultureJitter))
          problems.push(`${culture.id}: collectivism`);
        if (!within(culture.discipline, a.discipline, id.cultureJitter))
          problems.push(`${culture.id}: discipline`);
        if (!culture.values.every((v) => a.values.includes(v)))
          problems.push(`${culture.id}: values`);
      }
      const [fMin, fMax] = id.factions[t] ?? [0, 0];
      if (e.factions.length < fMin || e.factions.length > fMax) problems.push(`${e.id}: factions`);
      if (!e.factions.every((f) => f.kind in a.factions)) problems.push(`${e.id}: faction kind`);
      if (!(c.combat.posture in a.postures)) problems.push(`${e.id}: posture`);
    }
    expect(problems.slice(0, 10)).toEqual([]);
    expect(new Set(ALL.map((e) => e.civilization.archetype)).size).toBeGreaterThanOrEqual(14);
  });

  it('shifts archetype odds with World Affinities and type', () => {
    const plain = archetypeWeights('local-spacefarer', new Set<WorldTrait>());
    const heavy = archetypeWeights('local-spacefarer', new Set<WorldTrait>(['heavy-gravity']));
    expect(heavy['warrior-caste'] / plain['warrior-caste']).toBeCloseTo(2);
    expect(heavy['merchant-houses']).toBe(plain['merchant-houses']);
    const hive = archetypeWeights('pre-spacefaring', new Set<WorldTrait>(['hive-founder']));
    const total = Object.values(hive).reduce((s, w) => s + w, 0);
    expect(hive['hive-collective'] / total).toBeGreaterThan(0.4);
    expect(plain['scavenger-clans']).toBe(0);
    expect(
      archetypeWeights('pre-spacefaring', new Set<WorldTrait>(['wreckage']))['scavenger-clans'],
    ).toBeGreaterThan(0);
    const power = archetypeWeights('interstellar-power', new Set<WorldTrait>());
    expect(power.federation).toBeGreaterThan(power['agrarian-commune']);
    expect(Object.keys(plain).sort()).toEqual([...ENCLAVE_ARCHETYPES].sort());
  });

  it('places Scavenger Clans only near wreckage and links every Penal Colony to an exiler', () => {
    let scavengers = 0;
    let penal = 0;
    for (const { galaxy, placements, enclaves } of GALAXIES) {
      const living = new Set(
        placements.filter((p) => p.type !== 'pre-spacefaring').map((p) => p.id),
      );
      enclaves.forEach((e, i) => {
        const placement = placements[i];
        if (!placement) throw new Error('placement missing');
        if (e.civilization.archetype === 'scavenger-clans') {
          scavengers++;
          const wreckage = galaxy
            .sites()
            .within(placement.homePosition, id.wreckageRadius)
            .some((s) => s.kind === 'ruin' || s.kind === 'anomaly');
          expect(wreckage, e.id).toBe(true);
        }
        const exiler = e.civilization.exilerId;
        if (e.civilization.archetype === 'penal-colony') {
          penal++;
          expect(
            exiler === `vanished-${e.id}` ||
              (exiler !== null && living.has(exiler) && exiler !== e.id),
            e.id,
          ).toBe(true);
        } else {
          expect(exiler, e.id).toBeNull();
        }
      });
    }
    expect(scavengers).toBeGreaterThan(0);
    expect(penal).toBeGreaterThan(0);
  });

  it('carries every rule input: A.R.I. opinion, View of Uplift, readiness and combat character', () => {
    const opinions = ALL.map((e) => e.civilization.ariOpinion);
    expect(Math.min(...opinions)).toBeLessThan(15);
    expect(Math.max(...opinions)).toBeGreaterThan(85);
    const mean = (list: Enclave[], f: (e: Enclave) => number) =>
      list.reduce((s, e) => s + f(e), 0) / list.length;
    const meddlers = ALL.filter((e) => e.cultures.some((c) => c.nonInterference));
    const others = ALL.filter((e) => !e.cultures.some((c) => c.nonInterference));
    expect(mean(meddlers, (e) => e.civilization.upliftView)).toBeLessThan(
      mean(others, (e) => e.civilization.upliftView),
    );
    // A disciplined people holds together; an individualistic one fractures (0059 88o).
    const of = (a: string) => ALL.filter((e) => e.civilization.archetype === a);
    expect(mean(of('hive-collective'), (e) => e.civilization.combat.cohesion)).toBeGreaterThan(
      mean(of('syndicate'), (e) => e.civilization.combat.cohesion),
    );
    // Readiness inputs: pre-spacefaring Enclaves range from primitive to nearly ready.
    const pre = ALL.filter((e) => e.civilization.type === 'pre-spacefaring').map(
      (e) => e.civilization.technologyLevel,
    );
    expect(Math.min(...pre)).toBeLessThan(20);
    expect(Math.max(...pre)).toBeGreaterThan(35);
    expect(
      ALL.filter((e) => e.civilization.type === 'pre-spacefaring').every(
        (e) => e.civilization.expansionism === 0,
      ),
    ).toBe(true);
  });

  it('is deterministic and generates known Enclaves for a known seed', () => {
    const [first] = GALAXIES;
    if (!first) throw new Error('no galaxy');
    expect(generateEnclaves(first.seed, tools, first.galaxy, first.placements)).toEqual(
      first.enclaves,
    );
    expect(first.enclaves.slice(0, 3)).toMatchSnapshot();
  });
});
