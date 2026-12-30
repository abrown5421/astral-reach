// What each internal faction wants and objects to (0079 63b), as the faction panel shows it
// (AR-0130; 63h). Choices that meet a faction's wants raise its favor; its objections lower it.
import type { InternalFactionType, SevereEvent, TroubleArea } from '@astral-reach/sim';

export interface FactionStance {
  readonly wants: string;
  readonly objectsTo: string;
}

export const FACTION_STANCES: Readonly<Record<InternalFactionType, FactionStance>> = {
  crew: {
    wants: 'Ship upkeep, fair orders, independence from A.R.I.',
    objectsTo: 'Supporting A.R.I., reckless losses',
  },
  colonists: { wants: 'Needs met, growth', objectsTo: 'Shortages, war at home, tyranny' },
  'ari-loyalists': {
    wants: 'Supporting A.R.I., paying the tithe, following its orders',
    objectsTo: 'Defiance, defection',
  },
  academy: {
    wants: 'Research, Genetics, exploration, solved puzzles',
    objectsTo: 'Neglected science, limits on Genetics',
  },
  guilds: {
    wants: 'Industry, steady work, safe workplaces',
    objectsTo: 'Accidents, idle industry, strip-mining bans',
  },
  guard: {
    wants: 'Strong defenses, victories, respect',
    objectsTo: 'Military losses, appeasing enemies',
  },
  exchange: {
    wants: 'Trade, open routes, peace with partners',
    objectsTo: 'War, embargoes, raids on routes',
  },
  remembrance: {
    wants: 'Death care, the Hall of Remembrance, humans staying human',
    objectsTo: 'Hybrids, heavy gene therapy, Atrocities',
  },
  frontier: {
    wants: 'Supplies, protection, local autonomy',
    objectsTo: 'Neglect, being cut off, taxes sent home',
  },
  conquered: {
    wants: 'Fair treatment, then integration',
    objectsTo: 'Harsh rule, exploitation',
  },
};

/** The trouble a faction causes, in words (0079 63d): "slower tasks". */
export const TROUBLE_WORDS: Readonly<Record<TroubleArea, string>> = {
  'task-speed': 'slower tasks',
  growth: 'slower growth',
  sabotage: 'sabotage and reports to A.R.I.',
  research: 'slower research and puzzle readouts',
  'industry-output': 'lower industry output',
  defenses: 'weaker defenses',
  prices: 'worse prices',
  morale: 'lower morale',
  holdings: 'trouble at holdings',
};

/** The severe event a faction risks at Hated (0099 F5), in words. */
export const SEVERE_WORDS: Readonly<Record<SevereEvent, string>> = {
  mutiny: 'mutiny',
  strike: 'strikes',
  desertion: 'desertion',
  uprising: 'uprisings',
  sabotage: 'sabotage',
  protest: 'protests',
};

const REASONS: Readonly<Record<string, string>> = {
  'grant-concessions': 'Concessions',
  'grant-amnesty': 'Amnesty',
  'send-relief': 'Relief',
  abdicate: 'Abdication',
  prosperity: 'Prosperity',
  'atrocity-purge': 'The Purge, an Atrocity',
  'atrocity-traced-pathogen': 'A pathogen traced to you, an Atrocity',
  'atrocity-species-extermination': 'Exterminating a species, an Atrocity',
  'atrocity-conquered-extermination': 'Exterminating a conquered people, an Atrocity',
  'dev-change': 'A dev change',
  'dev-drift': 'Dev drift',
};

/** A favor log reason in words: "Amnesty"; unknown codes read as words ("faction-request"). */
export function favorReasonText(reason: string): string {
  const known = REASONS[reason];
  if (known !== undefined) return known;
  const words = reason.replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}
