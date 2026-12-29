// The material table (AR-0074, 0074, world/materials.md): every raw material the generator places,
// its rarity, and where physics lets it occur ("found is driven by physics").
//
// Not placed here: Timber, Plant Biomass, Solace Lichen, Fauna Harvest and Ferasilk come from life
// (E08); Relic Alloy only from sites (AR-0078). Nutrillium ore is handled by deposits.ts.

import { tuning } from '../tuning/index.js';
import type { Body } from './bodies.js';
import { tierIndex } from './habitability.js';
import type { BodyPhysics } from './physics.js';
import type { AtmosphereLayer, Region } from './regions.js';
import type { SystemStars } from './stellar.js';

export const RARITIES = ['common', 'uncommon', 'rare', 'very-rare'] as const;
export type Rarity = (typeof RARITIES)[number];

/** Where a deposit sits on its body. */
export type DepositPlace =
  | { readonly kind: 'region'; readonly regionId: string }
  | { readonly kind: 'layer'; readonly layerId: string }
  /** A belt or comet as a whole. */
  | { readonly kind: 'body' }
  /** A solid body's air. */
  | { readonly kind: 'atmosphere' };

/** Everything a material's rule may look at. */
export interface PlaceContext {
  readonly stars: SystemStars;
  readonly body: Body;
  readonly physics: BodyPhysics;
  readonly region: Region | null;
  readonly layer: AtmosphereLayer | null;
  readonly place: DepositPlace;
}

export interface MaterialRule {
  readonly id: string;
  readonly rarity: Rarity;
  /**
   * Special-place materials (only found in rare settings) use the flat `specialOdds` there instead
   * of their rarity's odds by zone.
   */
  readonly special?: boolean;
  /** True where physics allows this material. */
  readonly occurs: (c: PlaceContext) => boolean;
}

const conditions = () => tuning.generation.depositConditions.value;

// Place and physics tests shared by the rules.
const isRegion = (c: PlaceContext) => c.region !== null;
const isLayer = (c: PlaceContext) => c.layer !== null;
const isAir = (c: PlaceContext) => c.place.kind === 'atmosphere';
const isBelt = (c: PlaceContext) => c.body.type === 'asteroid-belt';
const isComet = (c: PlaceContext) => c.body.type === 'comet';
const comp = (c: PlaceContext) => c.physics.composition;
const terrain = (c: PlaceContext) => c.region?.terrain;
const land = (c: PlaceContext) => {
  const t = terrain(c);
  return t !== undefined && t !== 'ocean' && t !== 'ocean-shelf';
};
/** Rock to dig in: land on a body that isn't mostly ice. */
const rock = (c: PlaceContext) => land(c) && comp(c) !== 'ice-rich' && terrain(c) !== 'ice';
const wet = (c: PlaceContext) => c.physics.water !== 'none';
const airless = (c: PlaceContext) => c.physics.atmosphere.kind === 'none';
const volcanic = (c: PlaceContext) => terrain(c) === 'volcanic';
const rugged = (c: PlaceContext) => terrain(c) === 'mountains' || terrain(c) === 'highlands';
/** Hot water through rock: volcanic or mountain ground on a world with water. */
const hydrothermal = (c: PlaceContext) =>
  rock(c) && wet(c) && (volcanic(c) || terrain(c) === 'mountains');
const metallicAsteroids = (c: PlaceContext) => isBelt(c) && comp(c) === 'metal-rich';
const carbonAsteroids = (c: PlaceContext) => isBelt(c) && comp(c) === 'carbon-rich';
const stonyAsteroids = (c: PlaceContext) => isBelt(c) && comp(c) === 'silicate';
const activeStar = (c: PlaceContext) => c.stars.primary.flares || c.stars.primary.highRadiation;
const temperatureOf = (c: PlaceContext) => c.region?.temperature ?? c.physics.temperature;
const gas = (c: PlaceContext) => c.physics.atmosphere.gas;

export const MATERIAL_RULES: readonly MaterialRule[] = [
  // Volatiles and gases.
  {
    id: 'water-ice',
    rarity: 'common',
    occurs: (c) =>
      isComet(c) ||
      (isBelt(c) && c.body.zone === 'cold') ||
      (isRegion(c) &&
        wet(c) &&
        (terrain(c) === 'ice' ||
          (terrain(c) === 'craters' && c.region?.band === 'polar') ||
          c.region?.climate === 'frozen')),
  },
  { id: 'hydrogen', rarity: 'common', occurs: isLayer },
  {
    id: 'helium-3',
    rarity: 'rare',
    occurs: (c) => isLayer(c) || (isRegion(c) && airless(c) && land(c) && activeStar(c)),
  },
  {
    id: 'nitrogen',
    rarity: 'common',
    occurs: (c) =>
      (isAir(c) && (gas(c) === 'nitrogen' || gas(c) === 'nitrogen-oxygen')) ||
      (isRegion(c) && c.body.zone === 'cold' && temperatureOf(c) < conditions().coldIces),
  },
  {
    id: 'methane',
    rarity: 'common',
    occurs: (c) =>
      isLayer(c) ||
      (isAir(c) && gas(c) === 'methane') ||
      (isRegion(c) &&
        temperatureOf(c) < conditions().methaneLakes &&
        c.physics.atmosphere.pressure >= conditions().methaneLakesPressure),
  },
  {
    id: 'ammonia',
    rarity: 'uncommon',
    occurs: (c) =>
      isLayer(c) || (isRegion(c) && c.body.parentId !== null && comp(c) === 'ice-rich'),
  },
  {
    id: 'carbon-dioxide',
    rarity: 'common',
    occurs: (c) =>
      (isAir(c) && gas(c) === 'carbon-dioxide') ||
      (isRegion(c) && volcanic(c) && !airless(c)) ||
      (isRegion(c) && terrain(c) === 'ice' && c.body.zone === 'cold'),
  },
  { id: 'argon', rarity: 'uncommon', occurs: (c) => isAir(c) || isLayer(c) },

  // Metals and minerals.
  {
    id: 'iron-ore',
    rarity: 'common',
    occurs: (c) =>
      (rock(c) && comp(c) !== 'carbon-rich') || metallicAsteroids(c) || stonyAsteroids(c),
  },
  {
    id: 'nickel-ore',
    rarity: 'uncommon',
    occurs: (c) => metallicAsteroids(c) || (rock(c) && comp(c) === 'metal-rich'),
  },
  { id: 'chromite', rarity: 'uncommon', occurs: (c) => rock(c) && (volcanic(c) || rugged(c)) },
  {
    id: 'bauxite',
    rarity: 'uncommon',
    occurs: (c) => rock(c) && wet(c) && terrain(c) !== 'craters',
  },
  {
    id: 'ilmenite',
    rarity: 'uncommon',
    occurs: (c) => rock(c) && (volcanic(c) || airless(c)),
  },
  {
    id: 'copper-ore',
    rarity: 'uncommon',
    occurs: (c) => rock(c) && (volcanic(c) || hydrothermal(c)),
  },
  {
    id: 'tin-ore',
    rarity: 'uncommon',
    occurs: (c) => rock(c) && rugged(c) && comp(c) === 'silicate',
  },
  {
    id: 'cobalt-ore',
    rarity: 'rare',
    occurs: (c) => metallicAsteroids(c) || (rock(c) && rugged(c) && comp(c) === 'metal-rich'),
  },
  {
    id: 'lithium-brine',
    rarity: 'rare',
    occurs: (c) => rock(c) && terrain(c) === 'desert' && wet(c),
  },
  {
    id: 'rare-earth-ore',
    rarity: 'rare',
    occurs: (c) => rock(c) && (volcanic(c) || terrain(c) === 'highlands'),
  },
  { id: 'native-silver', rarity: 'rare', occurs: hydrothermal },
  { id: 'galena', rarity: 'uncommon', occurs: hydrothermal },
  { id: 'sphalerite', rarity: 'uncommon', occurs: hydrothermal },
  { id: 'native-gold', rarity: 'rare', occurs: (c) => hydrothermal(c) || metallicAsteroids(c) },
  {
    id: 'platinum-group-ore',
    rarity: 'very-rare',
    occurs: (c) =>
      metallicAsteroids(c) || (rock(c) && c.body.type === 'dwarf' && comp(c) === 'metal-rich'),
  },
  {
    id: 'uranium-ore',
    rarity: 'uncommon',
    occurs: (c) => rock(c) && (rugged(c) || terrain(c) === 'plains') && comp(c) !== 'carbon-rich',
  },
  {
    id: 'silica-sand',
    rarity: 'common',
    occurs: (c) =>
      (rock(c) &&
        comp(c) !== 'metal-rich' &&
        terrain(c) !== 'volcanic' &&
        terrain(c) !== 'caverns') ||
      stonyAsteroids(c),
  },
  {
    id: 'graphite',
    rarity: 'uncommon',
    occurs: (c) => (rock(c) && (comp(c) === 'carbon-rich' || rugged(c))) || carbonAsteroids(c),
  },
  { id: 'sulfur', rarity: 'uncommon', occurs: (c) => rock(c) && volcanic(c) },
  {
    id: 'phosphate-rock',
    rarity: 'uncommon',
    occurs: (c) => rock(c) && wet(c) && terrain(c) !== 'craters',
  },
  {
    id: 'halite',
    rarity: 'common',
    occurs: (c) =>
      isRegion(c) &&
      wet(c) &&
      (terrain(c) === 'desert' || terrain(c) === 'ocean-shelf' || terrain(c) === 'wetlands'),
  },
  {
    id: 'basalt',
    rarity: 'common',
    occurs: (c) =>
      rock(c) && (volcanic(c) || terrain(c) === 'plains' || terrain(c) === 'highlands'),
  },

  // Hydrocarbons and regolith.
  {
    id: 'hydrocarbon-tar',
    rarity: 'uncommon',
    occurs: (c) =>
      carbonAsteroids(c) ||
      (isRegion(c) &&
        temperatureOf(c) < conditions().hydrocarbonChemistry &&
        (comp(c) === 'carbon-rich' || gas(c) === 'methane')),
  },
  // Regolith covers every airless surface; deposits.ts places it everywhere it occurs.
  { id: 'regolith', rarity: 'common', occurs: (c) => (land(c) && airless(c)) || isBelt(c) },

  // Invented materials.
  {
    id: 'lumenite',
    rarity: 'rare',
    occurs: (c) =>
      land(c) && activeStar(c) && tierIndex(c.physics.factors.radiation) >= tierIndex('marginal'),
  },
  {
    id: 'hadalite',
    rarity: 'very-rare',
    special: true,
    occurs: (c) =>
      rock(c) &&
      c.physics.gravity >= conditions().highGravity &&
      (rugged(c) || terrain(c) === 'caverns'),
  },
  {
    id: 'nullstone',
    rarity: 'very-rare',
    special: true,
    occurs: (c) => (land(c) || isBelt(c)) && c.stars.primary.stellarRemnant,
  },
  {
    id: 'phase-ice',
    rarity: 'rare',
    occurs: (c) =>
      (isComet(c) || isBelt(c) || (isRegion(c) && wet(c))) &&
      temperatureOf(c) < conditions().phaseIce,
  },
  {
    id: 'zephyrium',
    rarity: 'rare',
    occurs: (c) => c.layer?.depth === 'middle' && c.body.type === 'gas-giant',
  },
];

export const MATERIAL_IDS: readonly string[] = MATERIAL_RULES.map((m) => m.id);

/** Raw materials that come from life, salvage or Ferals rather than from generated deposits. */
export const NOT_GENERATED: readonly string[] = [
  'timber',
  'plant-biomass',
  'fauna-harvest',
  'ferasilk',
  'solace-lichen',
  'relic-alloy',
];
