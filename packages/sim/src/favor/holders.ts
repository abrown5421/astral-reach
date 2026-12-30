// The favor holders every Commander has (AR-0118; 0033, 0079): A.R.I., and the internal factions of
// the Commander's own civilization. Enclaves and NPC factions are added at first contact (E13).

import { tuning } from '../tuning/index.js';

/** A.R.I.'s favor holder ID. */
export const ARI_HOLDER = 'ari';

/** The internal faction types (0079), in the order the UI lists them. */
export const INTERNAL_FACTION_TYPES = [
  'crew',
  'colonists',
  'ari-loyalists',
  'academy',
  'guilds',
  'guard',
  'exchange',
  'remembrance',
  'frontier',
  'conquered',
] as const;
export type InternalFactionType = (typeof INTERNAL_FACTION_TYPES)[number];

/** The internal factions a Commander starts with (0079): the Crew and the A.R.I. Loyalists. */
export const STARTING_FACTIONS = ['crew', 'ari-loyalists'] as const;

/**
 * An internal faction's type from its holder ID. Each conquered people is its own faction,
 * `conquered-<n>`; every other type has one faction whose ID is the type.
 */
export function internalFactionType(holderId: string): InternalFactionType | null {
  if (/^conquered-\d+$/.test(holderId)) return 'conquered';
  return (INTERNAL_FACTION_TYPES as readonly string[]).includes(holderId) &&
    holderId !== 'conquered'
    ? (holderId as InternalFactionType)
    : null;
}

/** An internal faction's role clout (0099 F5): how far it punches above its numbers. */
export function roleClout(type: InternalFactionType): number {
  return tuning.favor.roleClout.value[type];
}

/** The favor a new internal faction of this type starts with (0099 F5). */
export function startingFactionFavor(type: InternalFactionType): number {
  const start = tuning.favor.startingFavor.value;
  switch (type) {
    case 'crew':
      return start.crew;
    case 'ari-loyalists':
      return start.ariLoyalists;
    case 'colonists':
      return start.colonists;
    case 'conquered':
      return start.conqueredPeople;
    default:
      return start.otherFactions;
  }
}
