// What each unlock is called on screen (AR-0115), in glossary terms where the glossary has one.
// The registry (unlocks.ts) holds the IDs; this holds the names the milestone event lists.

import { UNLOCKS } from './unlocks.js';

const NAMES: Readonly<Record<string, string>> = {
  bridge: 'Bridge',
  'system-map': 'System map',
  departments: 'Departments',
  'local-star-chart': 'Local Star Chart',
  'cargo-tier-2': 'More cargo',
  farming: 'Farming',
  logistics: 'Logistics',
  haulers: 'Haulers',
  'colony-view': 'Colony view',
  'colonial-charter': 'Colonial Charter',
  'pvp-grace-period': 'PVP grace period',
  'department-level-2': 'Department level 2',
  'storage-tier-2': 'More storage',
  'jump-stage-2': 'Jump stage 2',
  'comms-nearby-systems': 'Comms to nearby systems',
  'sector-map': 'Sector map',
  holdings: 'Holdings',
  governors: 'Governors',
  'supply-routes': 'Supply Routes',
  genetics: 'Genetics',
  'department-level-3': 'Department level 3',
  shipyard: 'Shipyard',
  fleets: 'Fleets',
  policies: 'Policies',
  'comms-sector': 'Comms across the sector',
  'jump-stage-3': 'Jump stage 3',
  'department-level-4': 'Department level 4',
  'diplomacy-options': 'Diplomacy options',
  'advanced-structures': 'Advanced structures',
  'logistics-networks': 'Logistics Networks',
  'jump-stage-4': 'Jump stage 4',
  'department-level-5': 'Department level 5',
  dominion: 'Dominion',
  'dominion-currency': 'Dominion Currency',
  mint: 'Mint',
  'translocator-schematic-1': 'Translocator Schematic, first piece',
  'galaxy-map': 'Galaxy map',
  'comms-galaxy': 'Galaxy-wide comms',
  'diplomacy-overview': 'Diplomacy overview',
  'nutrillium-hybrids': 'Nutrillium Hybrids',
  'translocator-schematic-2': 'Translocator Schematic, second piece',
  'translocator-schematic-3': 'Translocator Schematic, third piece',
  'galactic-empire-title': 'Galactic Empire title',
  'galaxy-history-entry': "An entry in the galaxy's history",
};

const SURVEY_CAPABILITY = /^survey-capability-(\d+)$/;

/** An unlock's name on screen; throws for an ID the registry doesn't know. */
export function unlockName(id: string): string {
  if (Object.hasOwn(NAMES, id)) return NAMES[id] as string;
  const tier = SURVEY_CAPABILITY.exec(id);
  if (tier !== null && UNLOCKS.some((u) => u.id === id)) return `Survey Capability tier ${tier[1]}`;
  throw new Error(`The unlock ${id} has no name.`);
}
