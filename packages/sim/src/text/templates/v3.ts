// Template version 3 (AR-0089): only the templates new in this version. FROZEN once any galaxy uses
// it: a change here fails the fixture test (fixtures/templates-v3.ts). Put changed or new templates
// in a new version instead. How to write templates: docs/procedures/writing-templates.md.

/** One `{#pick}` of the options. */
const pick = (options: readonly string[]) => `{#pick}${options.join('{#or}')}{/pick}`;

/** A native name in one sound family: a start, a middle unless clipped, and an ending. */
const nameIn = (family: string, starts: string[], middles: string[], endings: string[]) =>
  `{#if language.${family}}${pick(starts)}{#if !clipped}${pick(middles)}{/if}${pick(endings)}{/if}`;

/** The sound families of native names (life/names.ts), exported for the name filter test. */
export const NATIVE_NAME_PARTS: Readonly<
  Record<string, readonly [readonly string[], readonly string[], readonly string[]]>
> = {
  hard: [
    ['Kr', 'Dr', 'Thr', 'Gr', 'Vor', 'Zh', 'Br', 'Dag', 'Tor', 'Ruk'],
    ['ag', 'un', 'or', 'ek', 'ul', 'az', 'ok', 'ar'],
    ['ath', 'uk', 'orn', 'ax', 'ek', 'ul', 'osh', 'ar', 'ux', 'ahd'],
  ],
  flowing: [
    ['Ael', 'Il', 'Sha', 'Ny', 'Lu', 'Ei', 'Wy', 'Sel', 'Ma', 'Ori'],
    ['l', 'n', 'r', 's', 'v', 'th', 'm', 'y'],
    ['ia', 'elle', 'ara', 'ine', 'eth', 'ua', 'iel', 'ora', 'essa', 'une'],
  ],
  chitter: [
    ['Tik', 'Zix', 'Kix', 'Chik', 'Tak', 'Xit', 'Krik', 'Sik', 'Zat', 'Tek'],
    ['a', 'i', 'u', 'e', 'o', 'ai', 'ee', 'ou'],
    ['ka', 'ti', 'xa', 'kri', 'zu', 'tak', 'chi', 'sik', 'xe', 'kit'],
  ],
  stately: [
    ['Val', 'Cor', 'Aur', 'Mer', 'Sev', 'Tal', 'Ost', 'Ver', 'Cal', 'Dom'],
    ['en', 'an', 'or', 'is', 'el', 'ar', 'iv', 'um'],
    ['ia', 'ine', 'us', 'ane', 'ium', 'os', 'ar', 'ent', 'is', 'ade'],
  ],
  drifting: [
    ['Sa', 'Ha', 'Ko', 'Na', 'Ru', 'Te', 'Yo', 'Mi', 'Pa', 'Lo'],
    ['ra', 'ki', 'lu', 'no', 'me', 'ta', 'vi', 'so'],
    ['ren', 'kai', 'vel', 'sho', 'mir', 'nai', 'lun', 'tov', 'rash', 'dei'],
  ],
};

/** Species name parts (life/names.ts): genus start and ending, and epithets by what they follow. */
export const SPECIES_NAME_PARTS = {
  genusStarts: ['Vel', 'Thra', 'Cor', 'Ith', 'Mor', 'Sar', 'Ner', 'Hal', 'Ul', 'Dra'],
  genusEndings: ['ax', 'on', 'ius', 'era', 'is', 'ops', 'yx', 'ane'],
  epithets: {
    aquatic: ['marinus', 'undosus', 'pelagicus'],
    aerial: ['volans', 'aerius', 'ventosus'],
    burrowing: ['fossor', 'cavernus', 'subterraneus'],
    heavy: ['gravis', 'pressus', 'robustus'],
    light: ['levis', 'gracilis', 'altus'],
    cold: ['glacialis', 'frigidus', 'nivalis'],
    hot: ['ardens', 'calidus', 'igneus'],
    other: ['communis', 'vulgaris', 'errans', 'varius'],
  },
} as const;

const epithet = (keys: readonly (keyof typeof SPECIES_NAME_PARTS.epithets)[]): string => {
  const [first, ...rest] = keys;
  if (first === undefined) return pick(SPECIES_NAME_PARTS.epithets.other);
  return `{#if ${first}}${pick(SPECIES_NAME_PARTS.epithets[first])}{#else}${epithet(rest)}{/if}`;
};

/** Each archetype's paragraph in an Enclave profile: two ways to say the same thing. */
const ARCHETYPE_LINES: Readonly<Record<string, readonly [string, string]>> = {
  hiveCollective: [
    'They think as one. Individuals serve the whole, and the hive decides together.',
    'Their minds are joined: no one of them acts alone, and the hive decides as a single will.',
  ],
  merchantHouses: [
    'Great trading houses run their affairs, and every deal is weighed for profit.',
    'Their society is a web of trading houses that compete for every contract and route.',
  ],
  theocracy: [
    'Faith orders their lives, and their priests speak for the state.',
    'Their faith is their law, and those who keep it rule.',
  ],
  warriorCaste: [
    'A warrior caste leads them, and standing is won in battle.',
    'Their leaders are their fighters; rank is earned through strength and held through victory.',
  ],
  scholarCouncil: [
    'A council of scholars governs, and knowledge decides policy.',
    'They are led by their learned, who weigh every question against what is known.',
  ],
  nomadFleets: [
    'They live aboard their fleets and travel more than they settle.',
    'Home for them is the fleet: they move from place to place and keep few fixed holdings.',
  ],
  machineCollective: [
    'Their people are machines, linked in one network that shares its work and its thought.',
    'They are a machine society, joined in a network that divides labor and judgment.',
  ],
  isolationists: [
    'They keep to themselves and admit few outsiders.',
    'They prefer to be left alone, and contact with them is rare and guarded.',
  ],
  agrarianCommune: [
    'They live by the land in shared communities, and the harvest sets their year.',
    'Their communities farm in common and divide what they grow.',
  ],
  federation: [
    'Many member peoples live under their shared rules, each with a voice.',
    'They are a union of member peoples bound by common law.',
  ],
  oligarchy: [
    'A few powerful families hold their wealth and their government.',
    'Power rests with a small circle of families who keep it among themselves.',
  ],
  mysticWanderers: [
    'They travel in search of meaning and read signs in the stars.',
    'They are seekers who move between places in pursuit of their visions.',
  ],
  syndicate: [
    'Cartels, smugglers and fixers run their society, and the black market is their economy.',
    'Their society runs on hidden deals: cartels and fixers hold more sway than any formal law.',
  ],
  penalColony: [
    'They are exiles, sent here as a punishment, and they have made a society of it.',
    'Their people were cast out by another Enclave and left to build a life where they were sent.',
  ],
  scavengerClans: [
    'Their clans live from wreckage: ruins, fallen powers and the debris of old wars.',
    'They are salvagers who strip what others left behind and live on what they find.',
  ],
  symbioticBiosphere: [
    'They live joined with the life of their world, and their society grows with it.',
    'Their people and their world’s life depend on each other, and they act as one ecosystem.',
  ],
};

const archetypeParagraph = Object.entries(ARCHETYPE_LINES)
  .map(([key, lines]) => `{#if archetype.${key}}${pick(lines)}{/if}`)
  .join('');

const nt = '{#if knowsNt9}They know NT-8 and NT-9.{#else}They know NT-8.{/if}';

export const TEMPLATES_V3: Readonly<Record<string, string>> = {
  // An Enclave's own name and its bodies' native names (life/names.ts): a start, a middle unless
  // the founding culture clips its names, and an ending, in the Enclave's sound family.
  'native-name': Object.entries(NATIVE_NAME_PARTS)
    .map(([family, [starts, middles, endings]]) =>
      nameIn(family, [...starts], [...middles], [...endings]),
    )
    .join(''),

  // A species' scientific-style name (life/names.ts): a genus, then an epithet that follows its
  // habitat or home world, first match wins.
  'species-name': [
    pick(SPECIES_NAME_PARTS.genusStarts),
    pick(SPECIES_NAME_PARTS.genusEndings),
    ' ',
    epithet(['aquatic', 'aerial', 'burrowing', 'heavy', 'light', 'cold', 'hot']),
  ].join(''),

  // A species' common name (life/names.ts): its feature and one of three words for its role.
  'species-common-name': '{feature} {#pick}{nounA}{#or}{nounB}{#or}{nounC}{/pick}',

  // A species description (life/life-text.ts): where it lives, then its body through its world.
  'species-description': [
    pick([
      'The {commonName} ({scientificName})',
      'The {commonName}, {scientificName},',
      '{scientificName}, the {commonName},',
    ]),
    ' {#if habitat.land}lives on {worldName}{/if}{#if habitat.water}lives in the waters of {worldName}{/if}',
    '{#if habitat.air}lives in the skies of {worldName}{/if}{#if habitat.underground}lives beneath the surface of {worldName}{/if}',
    '{#if habitat.space}lives in space at {worldName}{/if}. ',
    pick([
      'Its chemistry is {chemistry}.',
      'Its body is made of {chemistry}.',
      'Science lists its chemistry as {chemistry}.',
    ]),
    '\n\n',
    '{#if massless}It has no mass to speak of.{#else}',
    pick([
      'It grows to about {lengthMeters|number} m and {massKg|number} kg.',
      'A grown one measures about {lengthMeters|number} m and weighs {massKg|number} kg.',
      'Adults reach about {lengthMeters|number} m and {massKg|number} kg.',
    ]),
    '{/if}',
    '{#if heavyGravity} Under {gravityG|number} g it stays low and dense, with a heavy frame.{/if}',
    '{#if lowGravity}{#if !massless} In {gravityG|number} g it grows tall and light.{/if}{/if}',
    '{#if cold}{#if !massless} At {temperatureKelvin|number} K it holds its warmth behind thick layers.{/if}{/if}',
    '{#if hot}{#if !massless} At {temperatureKelvin|number} K it sheds heat through a broad, thin body.{/if}{/if}',
    '{#if irradiated}{#if !massless} Radiation is strong there, and its outer layers are hardened against it.{/if}{/if}',
    '{#if infrared}{#if !massless} Its eyes see in infrared, suited to the light of a dim red star.{/if}{/if}',
    '{#if ultraviolet}{#if !massless} Its eyes reach into ultraviolet under a hot, bright star.{/if}{/if}',
    ' ',
    pick([
      'It senses the world through {senses|list}.',
      'Its senses are {senses|list}.',
      'It finds its way by {senses|list}.',
    ]),
    '\n\n',
    pick([
      'It is {role|a} in its food chain.',
      'In its food chain it is {role|a}.',
      'Science classes it as {role|a}.',
    ]),
    ' {#if solitary}It lives alone.{#else}It lives in {group}.{/if}',
    ' {#if sapient}It is sapient: the people of an Enclave.{#else}',
    '{#if hostile}Its Disposition is Hostile, with {threat|a} Threat.{/if}',
    '{#if friendly}Its Disposition is Friendly, with {threat|a} Threat.{/if}',
    '{#if !hostile}{#if !friendly}Its Disposition is Neutral, with {threat|a} Threat.{/if}{/if}',
    '{/if}',
    '{#if edible} It is edible.{/if}',
  ].join(''),

  // An Enclave profile (life/life-text.ts): who they are, their archetype in their own paragraph,
  // their reach, their society and how they meet outsiders.
  'enclave-profile': [
    pick([
      'The {name} are an Enclave of {homeWorldName}, of the {archetypeLabel} archetype.',
      '{homeWorldName} is home to the {name}, an Enclave of the {archetypeLabel} archetype.',
      'The {name} are an Enclave of the {archetypeLabel} archetype, native to {homeWorldName}.',
    ]),
    ' ',
    pick([
      'Crews call their species the {founderName}.',
      'Their species is logged as the {founderName}.',
      'Science records their species as the {founderName}.',
    ]),
    '\n\n',
    archetypeParagraph,
    '{#if exiled}{#if exilerName} They were exiled by the {exilerName}.{#else} The Enclave that exiled them is gone.{/if}{/if}',
    '\n\n',
    '{#if type.preSpacefaring}',
    pick([
      'They have not yet left {homeWorldName}.',
      'They have never flown beyond {homeWorldName}.',
      'They live on {homeWorldName} alone, without spaceflight.',
    ]),
    ' They know no Nutrillium.{/if}',
    '{#if type.localSpacefarer}',
    pick([
      'They are a Local Spacefarer holding {systemsHeld|count:system:systems}.',
      'As a Local Spacefarer, they hold {systemsHeld|count:system:systems} around {homeWorldName}.',
      'They hold {systemsHeld|count:system:systems} as a Local Spacefarer.',
    ]),
    ` ${nt}{/if}`,
    '{#if type.interstellarPower}',
    pick([
      'They are an Interstellar Power spanning {sectorsHeld|count:sector:sectors}.',
      'As an Interstellar Power, they hold {sectorsHeld|count:sector:sectors}.',
      'Their territory as an Interstellar Power covers {sectorsHeld|count:sector:sectors}.',
    ]),
    ` ${nt}{/if}`,
    '\n\n',
    pick([
      'They are ruled by {government|a}.',
      'Their government is {government|a}.',
      '{government|a|cap} governs them.',
    ]),
    ' ',
    pick([
      'They hold {values|list} above all.',
      'They prize {values|list}.',
      'They value {values|list} most.',
    ]),
    ' ',
    pick([
      'They count {cultureCount|count:culture:cultures}{#if factionCount} and {factionCount|count:faction:factions}{/if}.',
      'Among them are {cultureCount|count:culture:cultures}{#if factionCount} and {factionCount|count:faction:factions}{/if}.',
      'Their society holds {cultureCount|count:culture:cultures}{#if factionCount} and {factionCount|count:faction:factions}{/if}.',
    ]),
    '\n\n',
    pick([
      'Toward outsiders they are {disposition}.',
      'With outsiders they are {disposition}.',
      'Their manner toward outsiders is {disposition}.',
    ]),
    ' ',
    pick([
      'Their forces keep {posture|a} doctrine.',
      'Their standing doctrine is {posture}.',
      'In war their doctrine is {posture}.',
    ]),
    ' ',
    pick([
      'Their technology level is {technology}.',
      'Science rates their technology as {technology}.',
      'Their technology is at {technology|a} level.',
    ]),
  ].join(''),
};
