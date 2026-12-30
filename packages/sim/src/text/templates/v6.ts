// Template version 6 (AR-0128): only the templates new in this version. FROZEN once any galaxy uses
// it: a change here fails the fixture test (fixtures/templates-v6.ts). Put changed or new templates
// in a new version instead. How to write templates: docs/procedures/writing-templates.md.

/** One `{#pick}` of the options. */
const pick = (options: readonly string[]) => `{#pick}${options.join('{#or}')}{/pick}`;

/** A two-part name: one of the first words, then one of the second. */
const name = (first: readonly string[], second: readonly string[]) =>
  `${pick(first)} ${pick(second)}`;

/** An Heir State's name for each heir faction (0082 56g), by its fact key. */
const HEIR_NAMES: readonly (readonly [string, string])[] = [
  [
    'crew',
    name(['The Voyager', 'The Shipborne', 'The Expedition'], ['Council', 'Assembly', 'Compact']),
  ],
  [
    'colonists',
    name(['The Settled', 'The Rooted', 'The Free'], ['Republic', 'Commonwealth', 'Assembly']),
  ],
  ['ariLoyalists', `The A.R.I. ${pick(['Protectorate', 'Mandate', 'Trust'])}`],
  [
    'academy',
    name(['The Learned', 'The Lucid', 'The Enlightened'], ['Collegium', 'Lyceum', 'Athenaeum']),
  ],
  ['guilds', name(['The Forged', 'The Working', 'The Industrial'], ['Union', 'Works', 'Combine'])],
  [
    'guard',
    name(['The Iron', 'The Vigilant', 'The Steel'], ['Directorate', 'Command', 'Protectorate']),
  ],
  ['exchange', name(['The Merchant', 'The Golden', 'The Open'], ['League', 'Combine', 'Concern'])],
  [
    'remembrance',
    name(['The Quiet', 'The Gentle', 'The Lasting'], ['Concord', 'Accord', 'Covenant']),
  ],
  [
    'frontier',
    name(['The Far', 'The Loose', 'The Wandering'], ['Confederation', 'Compact', 'Alliance']),
  ],
  [
    'conquered',
    name(['The Restored', 'The Reclaimed', 'The Returned'], ['Realm', 'Nation', 'Homeland']),
  ],
];

/** The heir faction's name in a sentence: "the Guard", or "The Guard" to start one. */
const HEIRS: readonly (readonly [string, string])[] = [
  ['crew', 'the Crew'],
  ['colonists', 'the Colonists'],
  ['ariLoyalists', 'the A.R.I. Loyalists'],
  ['academy', 'the Academy'],
  ['guilds', 'the Guilds'],
  ['guard', 'the Guard'],
  ['exchange', 'the Exchange'],
  ['remembrance', 'the Remembrance'],
  ['frontier', 'Frontier'],
  ['conquered', 'a conquered people'],
];
const heir = (start: boolean) =>
  HEIRS.map(
    ([key, text]) =>
      `{#if heir.${key}}${start ? text.charAt(0).toUpperCase() + text.slice(1) : text}{/if}`,
  ).join('');

export const TEMPLATES_V6: Readonly<Record<string, string>> = {
  // An NPC civilization's name (civilizations/text.ts): the seeded picks are the name. A Breakaway
  // and a Successor State by kind; an Heir State by the faction that inherited it.
  'npc-civilization-name': [
    `{#if kind.breakaway}${name(['The Free', 'The Sovereign', 'The Independent', 'The Separate'], ['Reach', 'Marches', 'Compact', 'Expanse'])}{/if}`,
    `{#if kind.successorState}${name(['The New', 'The Risen', 'The Reformed', 'The Second'], ['Republic', 'Commonwealth', 'Order', 'Union'])}{/if}`,
    `{#if kind.heirState}${HEIR_NAMES.map(([key, text]) => `{#if heir.${key}}${text}{/if}`).join('')}{/if}`,
  ].join(''),
  // One entry of the galaxy's history (civilizations/text.ts): what happened to the Commander's
  // civilization, in which year, and what it became.
  'galaxy-history-entry': [
    '{#if kind.fall}',
    pick([
      'In year {year}, {commanderName|possessive} people rose against their rule. Rebels seized the home world and rebranded the civilization, which lives on as a Successor State.',
      'Year {year}: the people of {commanderName} overthrew their Commander. The rebels took the home world and remade the civilization as a Successor State.',
      '{commanderName|possessive} rule ended in year {year}, when the people rose up. The rebels who seized the home world rebranded it as a Successor State.',
    ]),
    '{/if}',
    '{#if kind.retirement}',
    pick([
      `In year {year}, {commanderName} retired from command. ${heir(true)} inherited the civilization, which lives on as an Heir State.`,
      `Year {year}: {commanderName} retired from command, and ${heir(false)} took up the civilization. It lives on as an Heir State.`,
      `{commanderName|possessive} command ended in retirement in year {year}. The civilization passed to ${heir(false)} and lives on as an Heir State.`,
    ]),
    '{/if}',
    '{#if kind.breakaway}',
    pick([
      'In year {year}, holdings of {commanderName|possessive} civilization rebelled and broke away to form their own.',
      'Year {year}: rebel holdings left {commanderName|possessive} civilization and formed a Breakaway.',
      '{commanderName|possessive} civilization lost holdings to rebellion in year {year}. They broke away as a civilization of their own.',
    ]),
    '{/if}',
  ].join(''),
};
