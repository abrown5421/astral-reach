// Favor holders and tiers as the UI names them (AR-0118; glossary: Internal Faction, Favor Tier).
import type { FavorTier } from '@astral-reach/sim';

const HOLDER_NAMES: Readonly<Record<string, string>> = {
  crew: 'the Crew',
  colonists: 'the Colonists',
  'ari-loyalists': 'the A.R.I. Loyalists',
  academy: 'the Academy',
  guilds: 'the Guilds',
  guard: 'the Guard',
  exchange: 'the Exchange',
  remembrance: 'the Remembrance',
  frontier: 'Frontier',
  ari: 'A.R.I.',
};

/** A favor holder's name in a sentence ("the Crew", "A.R.I."); Enclaves get theirs with E13. */
export function favorHolderName(holderId: string, kind?: string): string {
  const known = HOLDER_NAMES[holderId];
  if (known !== undefined) return known;
  if (/^conquered-\d+$/.test(holderId)) return 'a conquered people';
  if (kind === 'enclave') return 'an Enclave';
  if (kind === 'npc-faction') return 'a faction';
  return holderId;
}

/** A tier's name: `neutral` → "Neutral". */
export const favorTierName = (tier: FavorTier | string): string =>
  tier.charAt(0).toUpperCase() + tier.slice(1);
