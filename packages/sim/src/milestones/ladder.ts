// The milestone ladder (AR-0110; 0066 49k, 0098 M2–M3, mechanics/milestones.md): all 21 milestones
// with their names, interface stages, requirements and unlocks. The amounts come from the tuning
// module (settled by 0098, Q96); this file only says which measure each amount applies to.

import type { InterfaceStage } from '../contract/interface.js';
import { tuning } from '../tuning/index.js';
import {
  MILESTONE_COUNT,
  MilestoneSchema,
  type Criterion,
  type Milestone,
  type MilestoneNumber,
  type MilestonePaths,
} from './schema.js';

interface Rung {
  readonly name: string;
  readonly unlocks: readonly string[];
}

/** Names and unlocks, in order (0066 49k, with 0068, 0077 and 0098 M3). */
const RUNGS: readonly Rung[] = [
  { name: 'Expedition', unlocks: ['bridge', 'system-map', 'departments'] },
  { name: 'Survey', unlocks: ['local-star-chart', 'cargo-tier-2'] },
  {
    name: 'Landfall',
    unlocks: [
      'farming',
      'logistics',
      'haulers',
      'colony-view',
      'colonial-charter',
      'pvp-grace-period',
    ],
  },
  { name: 'Settlement', unlocks: ['department-level-2', 'storage-tier-2'] },
  { name: 'Small Colony', unlocks: ['jump-stage-2', 'comms-nearby-systems'] },
  {
    name: 'Outpost',
    unlocks: ['sector-map', 'holdings', 'governors', 'supply-routes', 'genetics'],
  },
  { name: 'Colony', unlocks: ['department-level-3', 'shipyard', 'fleets'] },
  { name: 'Township', unlocks: ['policies'] },
  { name: 'Planetary Society', unlocks: ['comms-sector'] },
  { name: 'Interstellar Colony', unlocks: ['jump-stage-3'] },
  { name: 'System Network', unlocks: ['department-level-4'] },
  { name: 'Stellar Nation', unlocks: ['diplomacy-options'] },
  { name: 'Multi-System Nation', unlocks: ['advanced-structures'] },
  { name: 'Sector Presence', unlocks: ['logistics-networks'] },
  { name: 'Sector Power', unlocks: ['jump-stage-4', 'department-level-5'] },
  {
    name: 'Regional Power',
    unlocks: ['dominion', 'dominion-currency', 'mint', 'translocator-schematic-1'],
  },
  { name: 'Galactic Presence', unlocks: ['galaxy-map', 'comms-galaxy', 'diplomacy-overview'] },
  { name: 'Galactic Power', unlocks: ['nutrillium-hybrids'] },
  { name: 'Great Power', unlocks: ['translocator-schematic-2'] },
  { name: 'Ascendancy', unlocks: ['translocator-schematic-3'] },
  { name: 'Galactic Empire', unlocks: ['galactic-empire-title', 'galaxy-history-entry'] },
];

/** The interface stage of a milestone: Vessel 1–2, Home System 3–5, Sector 6–16, Galactic 17–21. */
export function milestoneStage(number: MilestoneNumber): InterfaceStage {
  if (number <= 2) return 'vessel';
  if (number <= 5) return 'home-system';
  if (number <= 16) return 'sector';
  return 'galactic';
}

const kebab = (name: string) => name.toLowerCase().replace(/[^a-z]+/g, '-');

/** The amount a tuning table gives a milestone, if any. */
function amount<T>(table: Readonly<Record<string, T>>, number: number): T | undefined {
  return Object.hasOwn(table, String(number)) ? table[String(number)] : undefined;
}

/** The core requirement of a milestone, from its settled amounts. */
function core(number: MilestoneNumber): Criterion[] {
  const t = tuning.milestones;
  const flags: Partial<Record<number, Criterion>> = {
    1: { measure: 'started' },
    2: { measure: 'arrivalSystemMapped' },
    3: { measure: 'homeWorldFounded' },
  };
  const criteria: Criterion[] = [];
  const flag = flags[number];
  if (flag !== undefined) criteria.push(flag);
  if (number === 4) criteria.push({ measure: 'firstWaveAwake' }, { measure: 'firstHarvest' });
  const holdings = amount(t.coreHoldings.value, number);
  if (holdings !== undefined) criteria.push({ measure: 'holdings', atLeast: holdings });
  const population = amount(t.corePopulation.value, number);
  if (population !== undefined) criteria.push({ measure: 'population', atLeast: population });
  const homeWorld = amount(t.coreHomeWorldStructures.value, number);
  if (homeWorld !== undefined) {
    criteria.push({ measure: 'homeWorldStructures', atLeast: homeWorld.count, minMark: 1 });
    if (homeWorld.markII > 0) {
      criteria.push({ measure: 'homeWorldStructures', atLeast: homeWorld.markII, minMark: 2 });
    }
  }
  const systems = amount(t.coreSystemsWithHoldings.value, number);
  if (systems !== undefined) criteria.push({ measure: 'systemsWithHoldings', atLeast: systems });
  const inSector = amount(t.coreSystemsInOneSector.value, number);
  if (inSector !== undefined) criteria.push({ measure: 'systemsInBestSector', atLeast: inSector });
  const sectors = amount(t.coreSectorsWithHoldings.value, number);
  if (sectors !== undefined) criteria.push({ measure: 'sectorsWithHoldings', atLeast: sectors });
  const far = amount(t.coreFarthestHolding.value, number);
  if (far !== undefined) criteria.push({ measure: 'farthestHoldingLy', atLeast: far });
  return criteria;
}

/** The three paths of a milestone (6–21), from its settled amounts; null before milestone 6. */
function paths(number: MilestoneNumber): MilestonePaths | null {
  const row = tuning.milestones.paths.value.find((r) => r.milestone === number);
  if (row === undefined) return null;
  return {
    expansion: [{ measure: 'holdings', atLeast: row.holdings }],
    development: [
      { measure: 'structuresWeighted', atLeast: row.structures },
      { measure: 'departmentsAtLevel', atLeast: row.departments, level: row.departmentLevel },
    ],
    influence: [
      { measure: 'influencePartners', atLeast: row.partners },
      ...(row.interstellarPowers > 0
        ? [
            {
              measure: 'interstellarPowerPartners' as const,
              atLeast: row.interstellarPowers,
              minTier: row.interstellarPowersAllied ? ('allied' as const) : null,
            },
          ]
        : []),
    ],
  };
}

function build(): readonly Milestone[] {
  if (RUNGS.length !== MILESTONE_COUNT) throw new Error('The ladder needs every milestone.');
  return Object.freeze(
    RUNGS.map((rung, i) => {
      const number = (i + 1) as MilestoneNumber;
      return Object.freeze(
        MilestoneSchema.parse({
          number,
          id: kebab(rung.name),
          name: rung.name,
          stage: milestoneStage(number),
          core: core(number),
          paths: paths(number),
          unlocks: rung.unlocks,
        }),
      );
    }),
  );
}

/** All 21 milestones, in order: `MILESTONES[n - 1]` is milestone n. */
export const MILESTONES: readonly Milestone[] = build();

/** Milestone `number` (1–21). */
export function milestone(number: MilestoneNumber): Milestone {
  const found = MILESTONES[number - 1];
  if (found === undefined) throw new Error(`There is no milestone ${number}.`);
  return found;
}
