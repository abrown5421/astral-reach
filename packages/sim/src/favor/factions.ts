// Internal factions (AR-0121; 0079, 0099 F5): the fixed set a Commander's people divide into. Each
// appears when there's a reason for it (63a), announced by an event, and each has wants and
// objections other systems name when a choice affects it (63e).
//
// A faction in trouble causes trouble in its own area (AR-0122); only the combined total, your
// people's favor, can end the game (0079 63d, 0082).

import type { EventInput } from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import {
  COMBINED_FAVOR_TIER_CHANGED_EVENT,
  favorOf,
  peopleFavor,
  refreshCollapse,
} from './change.js';
import { addFavorHolder } from './change.js';
import { internalFactionType, startingFactionFavor, type InternalFactionType } from './holders.js';
import { favorTier } from './tiers.js';
import { ensureFavorYear } from './years.js';

/** What makes a faction appear (0079 63b). The Crew and the A.R.I. Loyalists exist from the start. */
export const FACTION_TRIGGERS = [
  'first-wave-woken',
  'first-research-structure',
  'first-industrial-jobs',
  'first-defense-force',
  'first-trade',
  'first-death-care-structure',
  'first-outside-holding',
  'conquest',
] as const;
export type FactionTrigger = (typeof FACTION_TRIGGERS)[number];

/** The faction each trigger brings (0079 63b). Each conquest brings a new conquered people. */
export const FACTION_FOR_TRIGGER: Readonly<Record<FactionTrigger, InternalFactionType>> = {
  'first-wave-woken': 'colonists',
  'first-research-structure': 'academy',
  'first-industrial-jobs': 'guilds',
  'first-defense-force': 'guard',
  'first-trade': 'exchange',
  'first-death-care-structure': 'remembrance',
  'first-outside-holding': 'frontier',
  conquest: 'conquered',
};

/**
 * What factions want and object to (0079 63b), as tags other systems name when a choice affects
 * them. The same tag on two lists is a pull between factions (supporting A.R.I.: the Loyalists
 * want it, the Crew objects).
 */
export const FACTION_CONCERNS = [
  'ship-upkeep',
  'fair-orders',
  'independence-from-ari',
  'supporting-ari',
  'reckless-losses',
  'needs-met',
  'growth',
  'shortages',
  'war-at-home',
  'tyranny',
  'paying-the-tithe',
  'following-ari-orders',
  'defiance',
  'defection',
  'research',
  'genetics',
  'exploration',
  'solved-puzzles',
  'neglected-science',
  'limits-on-genetics',
  'industry',
  'steady-work',
  'safe-workplaces',
  'accidents',
  'idle-industry',
  'strip-mining-bans',
  'strong-defenses',
  'victories',
  'respect',
  'military-losses',
  'appeasing-enemies',
  'trade',
  'open-routes',
  'peace-with-partners',
  'war',
  'embargoes',
  'raids-on-routes',
  'death-care',
  'hall-of-remembrance',
  'humans-staying-human',
  'hybrids',
  'heavy-gene-therapy',
  'atrocities',
  'supplies',
  'protection',
  'local-autonomy',
  'neglect',
  'being-cut-off',
  'taxes-sent-home',
  'fair-treatment',
  'integration',
  'harsh-rule',
  'exploitation',
] as const;
export type FactionConcern = (typeof FACTION_CONCERNS)[number];

export interface FactionProfile {
  readonly wants: readonly FactionConcern[];
  readonly objectsTo: readonly FactionConcern[];
}

/** Each faction's wants and objections (0079 63b). */
export const FACTION_PROFILES: Readonly<Record<InternalFactionType, FactionProfile>> = {
  crew: {
    wants: ['ship-upkeep', 'fair-orders', 'independence-from-ari'],
    objectsTo: ['supporting-ari', 'reckless-losses'],
  },
  colonists: {
    wants: ['needs-met', 'growth'],
    objectsTo: ['shortages', 'war-at-home', 'tyranny'],
  },
  'ari-loyalists': {
    wants: ['supporting-ari', 'paying-the-tithe', 'following-ari-orders'],
    objectsTo: ['defiance', 'defection'],
  },
  academy: {
    wants: ['research', 'genetics', 'exploration', 'solved-puzzles'],
    objectsTo: ['neglected-science', 'limits-on-genetics'],
  },
  guilds: {
    wants: ['industry', 'steady-work', 'safe-workplaces'],
    objectsTo: ['accidents', 'idle-industry', 'strip-mining-bans'],
  },
  guard: {
    wants: ['strong-defenses', 'victories', 'respect'],
    objectsTo: ['military-losses', 'appeasing-enemies'],
  },
  exchange: {
    wants: ['trade', 'open-routes', 'peace-with-partners'],
    objectsTo: ['war', 'embargoes', 'raids-on-routes'],
  },
  remembrance: {
    wants: ['death-care', 'hall-of-remembrance', 'humans-staying-human'],
    objectsTo: ['hybrids', 'heavy-gene-therapy', 'atrocities'],
  },
  frontier: {
    wants: ['supplies', 'protection', 'local-autonomy'],
    objectsTo: ['neglect', 'being-cut-off', 'taxes-sent-home'],
  },
  conquered: {
    wants: ['fair-treatment', 'integration'],
    objectsTo: ['harsh-rule', 'exploitation'],
  },
};

/** The faction types that want a concern and those that object to it. */
export function factionsConcernedWith(concern: FactionConcern): {
  readonly want: readonly InternalFactionType[];
  readonly objectTo: readonly InternalFactionType[];
} {
  const types = Object.keys(FACTION_PROFILES) as InternalFactionType[];
  return {
    want: types.filter((t) => FACTION_PROFILES[t].wants.includes(concern)),
    objectTo: types.filter((t) => FACTION_PROFILES[t].objectsTo.includes(concern)),
  };
}

/** Event: an internal faction appeared among the Commander's people. */
export const FACTION_EMERGED_EVENT = 'faction-emerged';

/** The Commander's internal factions of a type (several for conquered peoples). */
export function factionsOfType(
  state: GalaxyState,
  commanderId: string,
  type: InternalFactionType,
): string[] {
  return Object.keys(favorOf(state, commanderId).holders).filter(
    (id) => internalFactionType(id) === type,
  );
}

/** The ID the next conquered people gets: one past the highest so far. */
function nextConqueredId(state: GalaxyState, commanderId: string): string {
  const numbers = factionsOfType(state, commanderId, 'conquered').map((id) =>
    Number(id.slice('conquered-'.length)),
  );
  return `conquered-${Math.max(0, ...numbers) + 1}`;
}

export interface FactionEmerged {
  readonly state: GalaxyState;
  readonly events: readonly EventInput[];
  /** The new faction's holder ID, or null if the faction already existed. */
  readonly holderId: string | null;
}

/**
 * The hook later systems call when a trigger happens (0079 63a): the faction appears at its
 * starting favor (0099 F5) with an announcement event. A faction that already exists doesn't
 * appear again; every conquest brings a new conquered people.
 */
export function emergeFaction(
  state: GalaxyState,
  commanderId: string,
  trigger: FactionTrigger,
  now: number,
): FactionEmerged {
  const type = FACTION_FOR_TRIGGER[trigger];
  if (type !== 'conquered' && factionsOfType(state, commanderId, type).length > 0) {
    return { state, events: [], holderId: null };
  }
  const holderId = type === 'conquered' ? nextConqueredId(state, commanderId) : type;
  const favor = startingFactionFavor(type);
  const combinedBefore = peopleFavor(state, commanderId, now);
  const added = addFavorHolder(state, commanderId, holderId, 'internal-faction', favor, now);
  // A conquered people's integration is counted by the favor year (AR-0123).
  const next = type === 'conquered' ? ensureFavorYear(added, commanderId, now) : added;
  const events: EventInput[] = [
    {
      kind: FACTION_EMERGED_EVENT,
      commanderId,
      data: { holderId, factionType: type, trigger, favor },
    },
  ];
  // A new faction changes the weighted average; say so if its tier moves.
  const combinedAfter = peopleFavor(next, commanderId, now);
  if (combinedBefore !== null && combinedAfter !== null) {
    const from = favorTier(combinedBefore);
    const to = favorTier(combinedAfter);
    if (from !== to) {
      events.push({ kind: COMBINED_FAVOR_TIER_CHANGED_EVENT, commanderId, data: { from, to } });
    }
  }
  // The collapse stage follows the new combined favor (AR-0126).
  const collapse = refreshCollapse(next, commanderId, now);
  return { state: collapse.state, events: [...events, ...collapse.events], holderId };
}
