// Civilization measures (AR-0111; 0098 M1, 0066): pure functions over a Commander's state that the
// milestone criteria (AR-0110) read, and that the "while you were away" report and the Chronicle can
// use too. Each measure reads through a small provider interface. Most of the systems they measure
// arrive in later epics: until then their providers give nothing (0 or false), and those epics
// register real ones (E13, E16, E20, E21, E24, E28). Departments and crew exist now.
//
// - Population: awake people (crew, colonists, soldiers, integrated conquered peoples); passengers in
//   cryo never count. Each population source adds its own people.
// - Holdings: settled or conquered, not counting the home world. Systems and sectors with holdings
//   count the home system and home sector once the home world is founded.
// - Structures: Mark II counts 2, Mark III counts 3.
// - Influence Partners: Enclaves at Friendly or better, and Enclaves or Commanders with an alliance
//   or a standing trade agreement. Each partner counts once, whichever way (and however many
//   sources) it qualifies.

import { departmentsOf } from '../departments/access.js';
import { transfersOf } from '../departments/crew.js';
import { DEPARTMENT_IDS } from '../departments/schema.js';
import type { GalaxyState } from '../galaxy/index.js';
import { FAVOR_TIERS, type Criterion, type FavorTier, FLAG_MEASURES } from './schema.js';

/** A holding, as the measures see it. */
export interface HoldingFact {
  readonly id: string;
  readonly systemId: string;
  readonly sectorId: string;
  /** Light years from the capital. */
  readonly distanceFromCapitalLy: number;
}

/** Where the home world is, once founded. */
export interface HomeFact {
  readonly systemId: string;
  readonly sectorId: string;
}

/** A structure, as the measures see it. */
export interface StructureFact {
  readonly mark: 1 | 2 | 3;
  readonly onHomeWorld: boolean;
}

/** Something that may make an Enclave or Commander an Influence Partner. */
export interface PartnerFact {
  /** The Enclave's or Commander's ID: the same partner from two sources counts once. */
  readonly id: string;
  readonly kind: 'enclave' | 'commander';
  readonly interstellarPower: boolean;
  /** The Commander's favor tier with them, if known (Enclaves). */
  readonly favor: FavorTier | null;
  readonly alliance: boolean;
  readonly tradeAgreement: boolean;
}

export type FlagMeasure = (typeof FLAG_MEASURES)[number];

type Source<T> = (state: GalaxyState, commanderId: string) => T;

/** Where each measure gets its facts. Lists add up; later epics append their sources. */
export interface MeasureProviders {
  /** People each source adds to the population (awake only). */
  readonly population: readonly Source<number>[];
  readonly holdings: readonly Source<readonly HoldingFact[]>[];
  readonly home: Source<HomeFact | null>;
  readonly structures: readonly Source<readonly StructureFact[]>[];
  readonly partners: readonly Source<readonly PartnerFact[]>[];
  /** Each flag is true if any of its sources says so. */
  readonly flags: Readonly<Record<FlagMeasure, readonly Source<boolean>[]>>;
}

/** The vessel's crew: in departments, in transfer between them, and the Department Heads. */
export function crewPopulation(state: GalaxyState, commanderId: string): number {
  const departments = departmentsOf(state, commanderId);
  if (departments === undefined) return 0;
  const assigned = DEPARTMENT_IDS.reduce((n, id) => n + departments[id].crew, 0);
  const heads = DEPARTMENT_IDS.filter((id) => departments[id].head !== null).length;
  const moving = transfersOf(state, commanderId).reduce((n, t) => n + t.count, 0);
  return assigned + heads + moving;
}

/** A Commander exists in the galaxy: Expedition, milestone 1. */
const started: Source<boolean> = (state, commanderId) =>
  Object.hasOwn(state.commanders, commanderId);

/** The providers that exist now: crew, departments and the start. Everything else gives nothing. */
export const MEASURE_PROVIDERS: MeasureProviders = Object.freeze({
  population: [crewPopulation],
  holdings: [],
  home: () => null,
  structures: [],
  partners: [],
  flags: {
    started: [started],
    arrivalSystemMapped: [],
    homeWorldFounded: [],
    firstWaveAwake: [],
    firstHarvest: [],
  },
});

/** Providers with more sources added (a later epic's, or a test's). */
export function withProviders(
  base: MeasureProviders,
  more: Partial<Omit<MeasureProviders, 'flags' | 'home'>> & {
    readonly home?: MeasureProviders['home'];
    readonly flags?: Partial<Record<FlagMeasure, readonly Source<boolean>[]>>;
  },
): MeasureProviders {
  const flags: Record<FlagMeasure, readonly Source<boolean>[]> = { ...base.flags };
  for (const flag of FLAG_MEASURES)
    flags[flag] = [...base.flags[flag], ...(more.flags?.[flag] ?? [])];
  return Object.freeze({
    population: [...base.population, ...(more.population ?? [])],
    holdings: [...base.holdings, ...(more.holdings ?? [])],
    home: more.home ?? base.home,
    structures: [...base.structures, ...(more.structures ?? [])],
    partners: [...base.partners, ...(more.partners ?? [])],
    flags,
  });
}

/** The civilization measures of one Commander, read once from its providers. */
export interface CivilizationMeasures {
  readonly population: number;
  readonly holdings: number;
  readonly systemsWithHoldings: number;
  readonly sectorsWithHoldings: number;
  /** Systems with holdings in the single sector that has the most. */
  readonly systemsInBestSector: number;
  /** Light years from the capital to the farthest holding (0 with none). */
  readonly farthestHoldingLy: number;
  /** Structures, Mark II counting 2 and Mark III 3. */
  readonly structuresWeighted: number;
  /** Structures on the home world at `mark` or better. */
  homeWorldStructures(minMark: number): number;
  /** Departments open at `level` or higher. */
  departmentsAtLevel(level: number): number;
  readonly influencePartners: number;
  /** Influence Partners that are Interstellar Powers, at `minTier` favor or better (null: any). */
  interstellarPowerPartners(minTier: FavorTier | null): number;
  readonly flags: Readonly<Record<FlagMeasure, boolean>>;
}

const tierAtLeast = (tier: FavorTier | null, min: FavorTier) =>
  tier !== null && FAVOR_TIERS.indexOf(tier) >= FAVOR_TIERS.indexOf(min);

/** Each partner once, with every way it qualifies combined. */
function mergePartners(facts: readonly PartnerFact[]): PartnerFact[] {
  const byId = new Map<string, PartnerFact>();
  for (const fact of facts) {
    const seen = byId.get(fact.id);
    if (seen === undefined) {
      byId.set(fact.id, fact);
      continue;
    }
    const favor =
      seen.favor === null
        ? fact.favor
        : fact.favor === null || tierAtLeast(seen.favor, fact.favor)
          ? seen.favor
          : fact.favor;
    byId.set(fact.id, {
      ...seen,
      interstellarPower: seen.interstellarPower || fact.interstellarPower,
      favor,
      alliance: seen.alliance || fact.alliance,
      tradeAgreement: seen.tradeAgreement || fact.tradeAgreement,
    });
  }
  return [...byId.values()];
}

/** Whether a partner fact makes them an Influence Partner (0098 M1). */
export function isInfluencePartner(partner: PartnerFact): boolean {
  return (
    (partner.kind === 'enclave' && tierAtLeast(partner.favor, 'friendly')) ||
    partner.alliance ||
    partner.tradeAgreement
  );
}

/** A Commander's civilization measures. */
export function civilizationMeasures(
  state: GalaxyState,
  commanderId: string,
  providers: MeasureProviders = MEASURE_PROVIDERS,
): CivilizationMeasures {
  // Each measure is worked out the first time it's read, so checking a milestone only reads the
  // measures its criteria name (AR-0112 checks after every command and timer).
  const once = <T>(compute: () => T): (() => T) => {
    let done = false;
    let value: T;
    return () => {
      if (!done) {
        value = compute();
        done = true;
      }
      return value;
    };
  };
  const all = <T>(sources: readonly Source<readonly T[]>[]) =>
    sources.flatMap((source) => source(state, commanderId));

  const population = once(() =>
    providers.population.reduce((n, source) => n + Math.max(0, source(state, commanderId)), 0),
  );
  const holdings = once(() => all(providers.holdings));
  const reach = once(() => {
    const home = providers.home(state, commanderId);
    const systems = new Set(holdings().map((h) => h.systemId));
    const sectors = new Set(holdings().map((h) => h.sectorId));
    const systemsBySector = new Map<string, Set<string>>();
    const add = (sectorId: string, systemId: string) => {
      const inSector = systemsBySector.get(sectorId) ?? new Set<string>();
      inSector.add(systemId);
      systemsBySector.set(sectorId, inSector);
    };
    for (const h of holdings()) add(h.sectorId, h.systemId);
    if (home !== null) {
      systems.add(home.systemId);
      sectors.add(home.sectorId);
      add(home.sectorId, home.systemId);
    }
    return {
      systems: systems.size,
      sectors: sectors.size,
      bestSector: Math.max(0, ...[...systemsBySector.values()].map((s) => s.size)),
    };
  });
  const structures = once(() => all(providers.structures));
  const partners = once(() => mergePartners(all(providers.partners)).filter(isInfluencePartner));
  const flags = once(
    () =>
      Object.fromEntries(
        FLAG_MEASURES.map((flag) => [
          flag,
          providers.flags[flag].some((source) => source(state, commanderId)),
        ]),
      ) as Record<FlagMeasure, boolean>,
  );

  return {
    get population() {
      return population();
    },
    get holdings() {
      return holdings().length;
    },
    get systemsWithHoldings() {
      return reach().systems;
    },
    get sectorsWithHoldings() {
      return reach().sectors;
    },
    get systemsInBestSector() {
      return reach().bestSector;
    },
    get farthestHoldingLy() {
      return Math.max(0, ...holdings().map((h) => h.distanceFromCapitalLy));
    },
    get structuresWeighted() {
      return structures().reduce((n, s) => n + s.mark, 0);
    },
    homeWorldStructures: (minMark) =>
      structures().filter((s) => s.onHomeWorld && s.mark >= minMark).length,
    departmentsAtLevel: (level) => {
      const departments = departmentsOf(state, commanderId);
      return departments === undefined
        ? 0
        : DEPARTMENT_IDS.filter((id) => departments[id].unlocked && departments[id].level >= level)
            .length;
    },
    get influencePartners() {
      return partners().length;
    },
    interstellarPowerPartners: (minTier) =>
      partners().filter(
        (p) => p.interstellarPower && (minTier === null || tierAtLeast(p.favor, minTier)),
      ).length,
    get flags() {
      return flags();
    },
  };
}

/** A criterion's current value: a number, or for a flag, 1 or 0. */
export function criterionValue(measures: CivilizationMeasures, criterion: Criterion): number {
  switch (criterion.measure) {
    case 'homeWorldStructures':
      return measures.homeWorldStructures(criterion.minMark);
    case 'departmentsAtLevel':
      return measures.departmentsAtLevel(criterion.level);
    case 'interstellarPowerPartners':
      return measures.interstellarPowerPartners(criterion.minTier);
    case 'started':
    case 'arrivalSystemMapped':
    case 'homeWorldFounded':
    case 'firstWaveAwake':
    case 'firstHarvest':
      return measures.flags[criterion.measure] ? 1 : 0;
    default:
      return measures[criterion.measure];
  }
}

/** What a criterion needs: its `atLeast`, or 1 for a flag. */
export function criterionTarget(criterion: Criterion): number {
  return 'atLeast' in criterion ? criterion.atLeast : 1;
}

/** Whether a criterion holds. */
export function criterionMet(measures: CivilizationMeasures, criterion: Criterion): boolean {
  return criterionValue(measures, criterion) >= criterionTarget(criterion);
}
