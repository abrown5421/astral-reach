// The materials catalog (AR-0154; 0038, 0043, 0044, 0074, world/materials.md): every material a
// Commander can collect, stockpile, trade or build with, as data. Raw materials are what's
// collected (43, plus Nutrillium ore, which the hold keeps by grade); refined materials and components are made from them. Each
// raw material's processing path lists what it refines into; each refined material lists what it
// comes from (any of its routes). Recipes, with amounts, are AR-0160.
//
// The generator's rules for where raw materials occur live in space/materials.ts; the rarities
// here are the same ones.

import { z } from 'zod';
import { NUTRILLIUM_IDS } from '../nutrillium/behaviors.js';
import {
  MATERIAL_RULES,
  NOT_GENERATED,
  NUTRILLIUM_ORE,
  ORE_GRADES,
  RARITIES,
  type OreGrade,
} from '../space/index.js';

export const MATERIAL_TIERS = ['raw', 'refined', 'component'] as const;
export type MaterialTier = (typeof MATERIAL_TIERS)[number];

/** How the master list groups materials (world/materials.md). */
export const MATERIAL_CATEGORIES = [
  'nutrillium',
  'volatiles-and-gases',
  'metals-and-minerals',
  'hydrocarbons-and-regolith',
  'biological',
  'invented',
  'refined',
  'components',
] as const;
export type MaterialCategory = (typeof MATERIAL_CATEGORIES)[number];

export const MATERIAL_CATEGORY_NAMES: Readonly<Record<MaterialCategory, string>> = {
  nutrillium: 'Nutrillium',
  'volatiles-and-gases': 'Volatiles and gases',
  'metals-and-minerals': 'Metals and minerals',
  'hydrocarbons-and-regolith': 'Hydrocarbons and regolith',
  biological: 'Biological',
  invented: 'Invented',
  refined: 'Refined materials',
  components: 'Components',
};

const KebabSchema = z.string().regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/);

export const MaterialSchema = z.strictObject({
  id: KebabSchema,
  name: z.string().min(1),
  category: z.enum(MATERIAL_CATEGORIES),
  tier: z.enum(MATERIAL_TIERS),
  origin: z.enum(['real', 'invented']),
  /** Raw materials only; Fauna Harvest and Nutrillium ore vary. */
  rarity: z.enum([...RARITIES, 'varies']).nullable(),
  /** Raw: usable as collected, as well as refined (e.g. Timber). */
  asCollected: z.boolean(),
  /** Raw: what it refines into (material or Nutrillium behavior IDs): its processing path. */
  refinesInto: z.array(KebabSchema),
  /** Refined: what it comes from, by any of its routes. Components get theirs from recipes (AR-0160). */
  from: z.array(KebabSchema),
});
export type Material = z.infer<typeof MaterialSchema>;

const rarityOf = (id: string) => MATERIAL_RULES.find((m) => m.id === id)?.rarity ?? null;

type RawCategory = Exclude<MaterialCategory, 'refined' | 'components'>;

function raw(
  id: string,
  name: string,
  category: RawCategory,
  refinesInto: readonly string[],
  options: { rarity?: Material['rarity']; asCollected?: boolean } = {},
): Material {
  return {
    id,
    name,
    category,
    tier: 'raw',
    origin: category === 'invented' || category === 'nutrillium' ? 'invented' : 'real',
    rarity: options.rarity ?? rarityOf(id),
    asCollected: options.asCollected ?? false,
    refinesInto: [...refinesInto],
    from: [],
  };
}

const refined = (id: string, name: string, from: readonly string[]): Material => ({
  id,
  name,
  category: 'refined',
  tier: 'refined',
  origin: 'real',
  rarity: null,
  asCollected: false,
  refinesInto: [],
  from: [...from],
});

const component = (id: string, name: string): Material => ({
  id,
  name,
  category: 'components',
  tier: 'component',
  origin: 'real',
  rarity: null,
  asCollected: false,
  refinesInto: [],
  from: [],
});

const GRADE_NAMES: Readonly<Record<OreGrade, string>> = {
  residual: 'Residual',
  poor: 'Poor',
  standard: 'Standard',
  rich: 'Rich',
};

/**
 * Mined Nutrillium ore as the hold keeps it, by grade (AR-0158): grade only changes how much ore a
 * refining run needs (0060 40c, R6), so ore of different grades doesn't mix.
 */
export function gradedOre(grade: OreGrade): string {
  return `${NUTRILLIUM_ORE}-${grade}`;
}

const RAW: readonly Material[] = [
  raw(NUTRILLIUM_ORE, 'Nutrillium Ore', 'nutrillium', NUTRILLIUM_IDS, { rarity: 'varies' }),
  ...ORE_GRADES.map((grade) =>
    raw(gradedOre(grade), `${GRADE_NAMES[grade]} Nutrillium Ore`, 'nutrillium', NUTRILLIUM_IDS, {
      rarity: 'varies',
    }),
  ),
  // Volatiles and gases (8).
  raw('water-ice', 'Water Ice', 'volatiles-and-gases', [
    'water',
    'oxygen',
    'hydrogen-fuel',
    'deuterium',
  ]),
  raw('hydrogen', 'Hydrogen', 'volatiles-and-gases', ['hydrogen-fuel', 'deuterium']),
  raw('helium-3', 'Helium-3', 'volatiles-and-gases', ['fusion-fuel']),
  raw('nitrogen', 'Nitrogen', 'volatiles-and-gases', ['breathing-mix', 'ammonia']),
  raw('methane', 'Methane', 'volatiles-and-gases', ['methyl-stock', 'polymers']),
  raw('ammonia', 'Ammonia', 'volatiles-and-gases', ['coolants', 'fertilizer', 'aramid-fiber']),
  raw('carbon-dioxide', 'Carbon Dioxide', 'volatiles-and-gases', ['oxygen', 'carbon']),
  raw('argon', 'Argon', 'volatiles-and-gases', ['industrial-gases']),
  // Metals and minerals (22).
  raw('iron-ore', 'Iron Ore', 'metals-and-minerals', ['iron', 'steel']),
  raw('nickel-ore', 'Nickel Ore', 'metals-and-minerals', ['nickel']),
  raw('chromite', 'Chromite', 'metals-and-minerals', ['chromium']),
  raw('bauxite', 'Bauxite', 'metals-and-minerals', ['aluminum']),
  raw('ilmenite', 'Ilmenite', 'metals-and-minerals', ['titanium', 'oxygen']),
  raw('copper-ore', 'Copper Ore', 'metals-and-minerals', ['copper']),
  raw('tin-ore', 'Tin Ore', 'metals-and-minerals', ['tin']),
  raw('cobalt-ore', 'Cobalt Ore', 'metals-and-minerals', ['cobalt']),
  raw('lithium-brine', 'Lithium Brine', 'metals-and-minerals', ['lithium']),
  raw('rare-earth-ore', 'Rare Earth Ore', 'metals-and-minerals', ['rare-earth-metals']),
  raw('native-silver', 'Native Silver', 'metals-and-minerals', ['silver']),
  raw('galena', 'Galena', 'metals-and-minerals', ['lead']),
  raw('sphalerite', 'Sphalerite', 'metals-and-minerals', ['zinc']),
  raw('native-gold', 'Native Gold', 'metals-and-minerals', ['gold']),
  raw('platinum-group-ore', 'Platinum-Group Ore', 'metals-and-minerals', ['platinum', 'palladium']),
  raw('uranium-ore', 'Uranium Ore', 'metals-and-minerals', ['fission-fuel']),
  raw('silica-sand', 'Silica Sand', 'metals-and-minerals', ['silicon', 'glass']),
  raw('graphite', 'Graphite', 'metals-and-minerals', ['carbon', 'carbon-fiber']),
  raw('sulfur', 'Sulfur', 'metals-and-minerals', ['sulfuric-acid']),
  raw('phosphate-rock', 'Phosphate Rock', 'metals-and-minerals', ['phosphorus', 'fertilizer']),
  raw('halite', 'Halite', 'metals-and-minerals', ['sodium', 'chlorine', 'potash']),
  raw('basalt', 'Basalt', 'metals-and-minerals', ['basalt-fiber', 'building-stone']),
  // Hydrocarbons and regolith (2).
  raw('hydrocarbon-tar', 'Hydrocarbon Tar', 'hydrocarbons-and-regolith', [
    'polymers',
    'resins',
    'lubricants',
    'carbon-fiber',
  ]),
  raw('regolith', 'Regolith', 'hydrocarbons-and-regolith', [
    'oxygen',
    'silicon',
    'iron',
    'sintered-bricks',
    'regocrete',
  ]),
  // Biological (3).
  raw('timber', 'Timber', 'biological', ['cellulose'], { rarity: 'uncommon', asCollected: true }),
  raw('plant-biomass', 'Plant Biomass', 'biological', ['rations', 'medical-extracts', 'biofuel'], {
    rarity: 'common',
  }),
  raw(
    'fauna-harvest',
    'Fauna Harvest',
    'biological',
    ['rations', 'hides', 'bone', 'medical-extracts'],
    {
      rarity: 'varies',
    },
  ),
  // Invented (8).
  raw('lumenite', 'Lumenite', 'invented', [], { asCollected: true }),
  raw('hadalite', 'Hadalite', 'invented', [], { asCollected: true }),
  raw('nullstone', 'Nullstone', 'invented', [], { asCollected: true }),
  raw('phase-ice', 'Phase Ice', 'invented', ['coolants'], { asCollected: true }),
  raw('zephyrium', 'Zephyrium', 'invented', [], { asCollected: true }),
  raw('ferasilk', 'Ferasilk', 'invented', [], { rarity: 'uncommon', asCollected: true }),
  raw('solace-lichen', 'Solace Lichen', 'invented', ['medical-extracts'], { rarity: 'rare' }),
  raw('relic-alloy', 'Relic Alloy', 'invented', [], { rarity: 'very-rare', asCollected: true }),
];

const REFINED: readonly Material[] = [
  refined('water', 'Water', ['water-ice']),
  refined('oxygen', 'Oxygen', ['water', 'water-ice', 'carbon-dioxide', 'ilmenite', 'regolith']),
  refined('hydrogen-fuel', 'Hydrogen fuel', ['water', 'water-ice', 'hydrogen']),
  refined('deuterium', 'Deuterium', ['water', 'water-ice', 'hydrogen']),
  refined('fusion-fuel', 'Fusion fuel', ['helium-3', 'deuterium']),
  refined('breathing-mix', 'Breathing mix', ['nitrogen', 'oxygen']),
  refined('sintered-bricks', 'Sintered bricks', ['regolith']),
  refined('regocrete', 'Regocrete', ['regolith']),
  refined('building-stone', 'Building stone', ['basalt']),
  refined('fission-fuel', 'Fission fuel', ['uranium-ore']),
  refined('iron', 'Iron', ['iron-ore', 'regolith']),
  refined('steel', 'Steel', ['iron-ore', 'iron', 'carbon']),
  refined('stainless-steel', 'Stainless steel', ['iron', 'chromium', 'nickel']),
  refined('nickel', 'Nickel', ['nickel-ore']),
  refined('chromium', 'Chromium', ['chromite']),
  refined('aluminum', 'Aluminum', ['bauxite']),
  refined('titanium', 'Titanium', ['ilmenite']),
  refined('titanium-alloys', 'Titanium alloys', ['titanium', 'aluminum']),
  refined('copper', 'Copper', ['copper-ore']),
  refined('tin', 'Tin', ['tin-ore']),
  refined('cobalt', 'Cobalt', ['cobalt-ore']),
  refined('lithium', 'Lithium', ['lithium-brine']),
  refined('rare-earth-metals', 'Rare earth metals', ['rare-earth-ore']),
  refined('silver', 'Silver', ['native-silver']),
  refined('lead', 'Lead', ['galena']),
  refined('zinc', 'Zinc', ['sphalerite']),
  refined('gold', 'Gold', ['native-gold']),
  refined('platinum', 'Platinum', ['platinum-group-ore']),
  refined('palladium', 'Palladium', ['platinum-group-ore']),
  refined('solder', 'Solder', ['tin', 'silver', 'copper', 'lead']),
  refined('brass', 'Brass', ['copper', 'zinc']),
  refined('galvanized-steel', 'Galvanized steel', ['steel', 'zinc']),
  refined('carbon', 'Carbon', ['carbon-dioxide', 'graphite']),
  refined('silicon', 'Silicon', ['silica-sand', 'carbon', 'regolith']),
  refined('glass', 'Glass', ['silica-sand']),
  refined('methyl-stock', 'Methyl stock', ['methane']),
  refined('silicone', 'Silicone', ['silicon', 'methyl-stock']),
  refined('polymers', 'Polymers', ['hydrocarbon-tar', 'methane']),
  refined('resins', 'Resins', ['hydrocarbon-tar']),
  refined('carbon-fiber', 'Carbon fiber', ['graphite', 'hydrocarbon-tar']),
  refined('aramid-fiber', 'Aramid fiber', ['polymers', 'ammonia']),
  refined('basalt-fiber', 'Basalt fiber', ['basalt']),
  refined('lubricants', 'Lubricants', ['hydrocarbon-tar']),
  // 0088 87a: the Coolant Loop's coolant is refined from water ice; ammonia makes a better blend.
  refined('coolants', 'Coolants', ['ammonia', 'phase-ice', 'water']),
  refined('industrial-gases', 'Industrial gases', ['argon', 'nitrogen', 'oxygen', 'hydrogen']),
  refined('sulfuric-acid', 'Sulfuric acid', ['sulfur']),
  refined('phosphorus', 'Phosphorus', ['phosphate-rock']),
  refined('sodium', 'Sodium', ['halite']),
  refined('chlorine', 'Chlorine', ['halite']),
  refined('potash', 'Potash', ['halite']),
  refined('fertilizer', 'Fertilizer', ['phosphate-rock', 'ammonia', 'potash']),
  refined('batteries-stock', 'Batteries stock', ['lithium', 'cobalt', 'sulfuric-acid']),
  refined('magnets', 'Magnets', ['rare-earth-metals', 'iron']),
  refined('cellulose', 'Cellulose', ['timber']),
  refined('biofuel', 'Biofuel', ['plant-biomass']),
  refined('hides', 'Hides', ['fauna-harvest']),
  refined('bone', 'Bone', ['fauna-harvest']),
  refined('rations', 'Rations', ['plant-biomass', 'fauna-harvest']),
  refined('medical-extracts', 'Medical extracts', [
    'plant-biomass',
    'fauna-harvest',
    'solace-lichen',
  ]),
];

/** Built from refined materials at a Fabricator (0069); recipes are AR-0160. */
const COMPONENTS: readonly Material[] = [
  component('structural-frame', 'Structural Frame'),
  component('hull-plating', 'Hull Plating'),
  component('habitat-panels-and-seals', 'Habitat Panels and Seals'),
  component('wiring', 'Wiring'),
  component('circuit-boards', 'Circuit Boards'),
  component('sensors', 'Sensors'),
  component('machinery', 'Machinery'),
  component('power-cells', 'Power Cells'),
  component('coolant-systems', 'Coolant Systems'),
  component('shielding', 'Shielding'),
  component('superconductors', 'Superconductors'),
  component('medical-supplies', 'Medical Supplies'),
  component('weapon-systems', 'Weapon Systems'),
  component('jump-drive-parts', 'Jump Drive Parts'),
];

/** Every material, in the master list's order. */
export const MATERIALS: readonly Material[] = Object.freeze([...RAW, ...REFINED, ...COMPONENTS]);

const BY_ID: ReadonlyMap<string, Material> = new Map(MATERIALS.map((m) => [m.id, m]));

export const CATALOG_IDS: readonly string[] = MATERIALS.map((m) => m.id);

export function isMaterialId(id: string): boolean {
  return BY_ID.has(id);
}

/** A material by ID; throws on an unknown one. */
export function material(id: string): Material {
  const found = BY_ID.get(id);
  if (found === undefined) throw new Error(`No material "${id}".`);
  return found;
}

/** A material's name, or the ID itself if there is no such material. */
export function materialName(id: string): string {
  return BY_ID.get(id)?.name ?? id;
}

export const MaterialIdSchema = KebabSchema.refine(isMaterialId, { message: 'No such material.' });

// Raw materials the generator places, plus those from life and salvage, are all in the list.
export const COLLECTED_RAW: readonly string[] = [
  NUTRILLIUM_ORE,
  ...ORE_GRADES.map(gradedOre),
  ...MATERIAL_RULES.map((m) => m.id),
  ...NOT_GENERATED,
];
