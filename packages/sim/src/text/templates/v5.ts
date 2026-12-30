// Template version 5 (AR-0115): only the templates new in this version. FROZEN once any galaxy uses
// it: a change here fails the fixture test (fixtures/templates-v5.ts). Put changed or new templates
// in a new version instead. How to write templates: docs/procedures/writing-templates.md.

/** One `{#pick}` of the options. */
const pick = (options: readonly string[]) => `{#pick}${options.join('{#or}')}{/pick}`;

/** Text shown only for milestone `n`, after a space; none if it has nothing to add. */
const at = (n: number, text: string) => (text === '' ? '' : `{#if milestone.m${n}} ${text}{/if}`);

/** What each milestone marks and opens (0066 49k, 0098 M3), one line each (19 and 20: their piece). */
const MILESTONE_LINES: readonly string[] = [
  'The bridge, the system map and the departments are open.',
  'A Local Star Chart now shows the systems within jump range, and the vessel can carry more cargo.',
  'The home world is founded. Farming, Logistics, Haulers and the colony view open, with the Colonial Charter.',
  'Departments can now rise to level 2, and storage grows.',
  'The jump drive reaches stage 2, and comms reach nearby systems.',
  'The first Holding is held. The sector map, Governors, Supply Routes and Genetics open.',
  'Departments can now rise to level 3. The shipyard and fleets open.',
  'Policies open.',
  'Comms now reach across the sector.',
  'The civilization holds a Holding in another system. The jump drive reaches stage 3.',
  'Holdings now span several systems. Departments can rise to level 4.',
  'New diplomacy options open.',
  'Advanced structures open.',
  'Logistics Networks open.',
  'The jump drive reaches stage 4, and departments can rise to level 5.',
  'The civilization can name its Dominion and its Dominion Currency, and build a Mint.',
  'Holdings now reach far from the capital. The galaxy map, galaxy-wide comms and the diplomacy overview open.',
  'Nutrillium Hybrids are now possible.',
  '',
  '',
  "The civilization is a Galactic Empire. Its title and an entry in the galaxy's history are recorded.",
];

export const TEMPLATES_V5: Readonly<Record<string, string>> = {
  // A milestone event (milestones/events.ts): the milestone reached, a new interface stage if it
  // starts one, what it opens, and any Translocator Schematic piece.
  'milestone-event': [
    pick([
      'Milestone {number}: {name}.',
      '{name} is reached: milestone {number}.',
      'The civilization reaches milestone {number}, {name}.',
    ]),
    `{#if stageReached} ${pick([
      'The {stageName} stage begins.',
      'The interface opens to the {stageName} stage.',
    ])}{/if}`,
    MILESTONE_LINES.map((line, i) => at(i + 1, line)).join(''),
    `{#if schematicFound} ${pick([
      'The {schematicPiece} piece of the Translocator Schematic is recovered.',
      'The Translocator Schematic gains its {schematicPiece} piece.',
    ])}{/if}`,
    '{#if translocatorReady} With all three pieces, the Translocator can now be built.{/if}',
  ].join(''),

  // A.R.I.'s message for a milestone event: an intergalactic empire, vast beyond any Commander,
  // noting one civilization's step (0066 49h). What it asks grows with the milestone, for balance.
  'milestone-ari-message': [
    pick([
      'A.R.I. records milestone {number}, {name}, as it records every step in every galaxy it spans.',
      'From across the galaxies it holds, A.R.I. acknowledges milestone {number}, {name}.',
      'The Astral Reach Institute notes {name} in the records it keeps for every galaxy.',
    ]),
    ' ',
    '{#if stage.vessel}',
    pick([
      'Its interest in the expedition is what it has always been: Nutrillium.',
      'Its instructions are unchanged. It expects the Nutrillium to keep coming.',
    ]),
    '{/if}',
    '{#if stage.homeSystem}',
    pick([
      'A settled world is a steadier source of Nutrillium, and A.R.I. now counts it as one.',
      'What A.R.I. asks of a civilization grows with it, and this one is growing.',
    ]),
    '{/if}',
    '{#if stage.sector}',
    pick([
      'What A.R.I. asks of a civilization grows with it, and this one now spans more than one world.',
      'A.R.I. weighs its orders by what a civilization can deliver. This one can deliver more now.',
    ]),
    '{/if}',
    '{#if stage.galactic}{#if milestone.m21}',
    pick([
      'A Galactic Empire holds one galaxy. A.R.I. spans them all.',
      "One galaxy is now this civilization's. A.R.I. remains in every one of them.",
    ]),
    '{#else}',
    pick([
      'One galaxy is a small part of what A.R.I. spans, and it says so.',
      'A.R.I. measures this civilization against a galaxy. It measures itself against all of them.',
    ]),
    '{/if}{/if}',
  ].join(''),
};
