// Stars (AR-0070, 0094 G3): each system's main star and any companions, from the system seed.
//
// Real physics, simplified. Main-sequence stars get radius, brightness and temperature from mass;
// red giants, white dwarfs and pulsars draw radius and temperature and get brightness from those
// (the Stefan–Boltzmann law). Color follows temperature. The habitable zone comes from the
// brightness of the stars the planets circle: the main star plus any close companion.
//
// Units: mass in solar masses, radius in solar radii, brightness in solar luminosities,
// temperature in kelvin, separations and the habitable zone in astronomical units.

import type { Seed } from '../rng/index.js';
import { tuning } from '../tuning/index.js';
import type { GenerationTools } from './shape.js';

/** The star classes players learn, from the most common up, then the rare ones (glossary: Star Class). */
export const STAR_CLASSES = [
  'red-dwarf',
  'orange-dwarf',
  'yellow-star',
  'white-star',
  'blue-white-star',
  'blue-star',
  'red-giant',
  'white-dwarf',
  'pulsar',
] as const;
export type StarClass = (typeof STAR_CLASSES)[number];

/** Main-sequence classes, in order of mass: their mass ranges meet end to end. */
export const MAIN_SEQUENCE_CLASSES = STAR_CLASSES.slice(0, 6) as readonly StarClass[];

export const STAR_COLORS = ['red', 'orange', 'yellow', 'white', 'blue-white', 'blue'] as const;
export type StarColor = (typeof STAR_COLORS)[number];

/** Each main-sequence class's color, in the same order; a color covers its class's temperatures. */
const CLASS_COLORS: readonly StarColor[] = [
  'red',
  'orange',
  'yellow',
  'white',
  'blue-white',
  'blue',
];

/** The Sun's surface temperature in kelvin, the anchor for the temperature formula. */
export const SOLAR_TEMPERATURE = 5772;

export interface Star {
  readonly starClass: StarClass;
  readonly mass: number;
  readonly radius: number;
  readonly brightness: number;
  readonly temperature: number;
  readonly color: StarColor;
  /** Blue stars and pulsars bathe their systems in radiation. */
  readonly highRadiation: boolean;
  /** White dwarfs and pulsars: what is left of a dead star (Nullstone forms around these). */
  readonly stellarRemnant: boolean;
  /** A flaring red dwarf: bursts of radiation that harm its worlds. */
  readonly flares: boolean;
}

export interface Companion extends Star {
  /** Distance from the main star in astronomical units. */
  readonly separation: number;
  /** Close companions are circled by the system's planets along with the main star. */
  readonly close: boolean;
}

export interface SystemStars {
  readonly primary: Star;
  readonly companions: readonly Companion[];
  /** The brightness the planets receive: the main star plus any close companion. */
  readonly centralBrightness: number;
  /** The band of orbits (astronomical units) where a world could hold liquid water. */
  readonly habitableZone: { readonly inner: number; readonly outer: number };
}

type Range = readonly [number, number];

export interface StarClassParams {
  readonly weight: number;
  readonly mass: Range;
  readonly radius?: Range | undefined;
  readonly temperature?: Range | undefined;
}

export interface StarParams {
  readonly classes: Readonly<Record<StarClass, StarClassParams>>;
  readonly binaryChance: number;
  readonly tripleChance: number;
  readonly closeCompanionChance: number;
  readonly closeCompanionSeparation: Range;
  readonly wideCompanionSeparation: Range;
  readonly companionMassRatio: Range;
  readonly flareStarChance: number;
  readonly habitableZoneFlux: Range;
}

let fromTuning: StarParams | undefined;

/** The star numbers from the tuning module (made once: tuning is frozen). */
export function starParamsFromTuning(): StarParams {
  fromTuning ??= readTuning();
  return fromTuning;
}

function readTuning(): StarParams {
  const g = tuning.generation;
  const c = g.starClasses.value;
  return {
    classes: {
      'red-dwarf': c.redDwarf,
      'orange-dwarf': c.orangeDwarf,
      'yellow-star': c.yellowStar,
      'white-star': c.whiteStar,
      'blue-white-star': c.blueWhiteStar,
      'blue-star': c.blueStar,
      'red-giant': c.redGiant,
      'white-dwarf': c.whiteDwarf,
      pulsar: c.pulsar,
    },
    binaryChance: g.binaryChance.value,
    tripleChance: g.tripleChance.value,
    closeCompanionChance: g.closeCompanionChance.value,
    closeCompanionSeparation: g.closeCompanionSeparation.value,
    wideCompanionSeparation: g.wideCompanionSeparation.value,
    companionMassRatio: g.companionMassRatio.value,
    flareStarChance: g.flareStarChance.value,
    habitableZoneFlux: g.habitableZoneFlux.value,
  };
}

/** A main-sequence star's brightness from its mass (the mass–luminosity relation). */
export function mainSequenceBrightness(mass: number): number {
  if (mass < 0.43) return 0.23 * mass ** 2.3;
  if (mass < 2) return mass ** 4;
  return 1.4 * mass ** 3.5;
}

/** A main-sequence star's radius from its mass. */
export function mainSequenceRadius(mass: number): number {
  return mass < 1 ? mass ** 0.8 : mass ** 0.57;
}

/** Surface temperature from brightness and radius (Stefan–Boltzmann, in solar units). */
export function temperatureFrom(brightness: number, radius: number): number {
  return SOLAR_TEMPERATURE * (brightness / radius ** 2) ** 0.25;
}

/** Brightness from radius and temperature (Stefan–Boltzmann, in solar units). */
export function brightnessFrom(radius: number, temperature: number): number {
  return radius ** 2 * (temperature / SOLAR_TEMPERATURE) ** 4;
}

const colorLimits = new WeakMap<StarParams, readonly number[]>();

/**
 * The color a star of this temperature shows. The cut points are the temperatures at the top of
 * each main-sequence class, so a main-sequence star always shows its class's color.
 */
export function colorForTemperature(
  temperature: number,
  params: StarParams = starParamsFromTuning(),
): StarColor {
  let limits = colorLimits.get(params);
  if (limits === undefined) {
    limits = MAIN_SEQUENCE_CLASSES.slice(0, -1).map((starClass) => {
      const mass = params.classes[starClass].mass[1];
      return temperatureFrom(mainSequenceBrightness(mass), mainSequenceRadius(mass));
    });
    colorLimits.set(params, limits);
  }
  const index = limits.findIndex((limit) => temperature < limit);
  return CLASS_COLORS[index === -1 ? CLASS_COLORS.length - 1 : index] ?? 'blue';
}

/** The habitable zone around stars of this combined brightness. */
export function habitableZoneFor(brightness: number, params: StarParams = starParamsFromTuning()) {
  const [innerFlux, outerFlux] = params.habitableZoneFlux;
  return { inner: Math.sqrt(brightness / innerFlux), outer: Math.sqrt(brightness / outerFlux) };
}

/** The main-sequence class whose mass range holds this mass (clamped to the ends). */
export function mainSequenceClassFor(
  mass: number,
  params: StarParams = starParamsFromTuning(),
): StarClass {
  for (const starClass of MAIN_SEQUENCE_CLASSES) {
    if (mass < params.classes[starClass].mass[1]) return starClass;
  }
  return 'blue-star';
}

/** The stars of a system, from its seed (`systemSeedFor`). */
export function generateSystemStars(
  systemSeed: Seed,
  tools: GenerationTools,
  params: StarParams = starParamsFromTuning(),
): SystemStars {
  const rng = tools.rng(tools.seeds.stream(systemSeed, 'stars', 'main'));
  const logRange = ([min, max]: Range) => Math.exp(rng.range(Math.log(min), Math.log(max)));

  const makeStar = (starClass: StarClass, mass: number): Star => {
    const ranges = params.classes[starClass];
    let radius: number;
    let brightness: number;
    let temperature: number;
    if (ranges.radius && ranges.temperature) {
      radius = rng.range(ranges.radius[0], ranges.radius[1]);
      temperature = rng.range(ranges.temperature[0], ranges.temperature[1]);
      brightness = brightnessFrom(radius, temperature);
    } else {
      radius = mainSequenceRadius(mass);
      brightness = mainSequenceBrightness(mass);
      temperature = temperatureFrom(brightness, radius);
    }
    const flares = starClass === 'red-dwarf' && rng.chance(params.flareStarChance);
    return {
      starClass,
      mass,
      radius,
      brightness,
      temperature,
      color: colorForTemperature(temperature, params),
      highRadiation: starClass === 'blue-star' || starClass === 'pulsar',
      stellarRemnant: starClass === 'white-dwarf' || starClass === 'pulsar',
      flares,
    };
  };

  const drawClass = (classes: readonly StarClass[]) =>
    rng.weightedPick(classes, (starClass) => params.classes[starClass].weight);
  const drawMass = (starClass: StarClass) => {
    const [min, max] = params.classes[starClass].mass;
    return rng.range(min, max);
  };

  const primaryClass = drawClass(STAR_CLASSES);
  const primary = makeStar(primaryClass, drawMass(primaryClass));
  const isMainSequence = MAIN_SEQUENCE_CLASSES.includes(primaryClass);

  const roll = rng.nextFloat();
  const count =
    roll < params.tripleChance ? 2 : roll < params.tripleChance + params.binaryChance ? 1 : 0;
  const companions: Companion[] = [];
  const minMass = params.classes['red-dwarf'].mass[0];
  for (let i = 0; i < count; i++) {
    let starClass: StarClass;
    let mass: number;
    if (isMainSequence) {
      mass = Math.max(minMass, primary.mass * rng.range(...params.companionMassRatio));
      starClass = mainSequenceClassFor(mass, params);
    } else {
      starClass = drawClass(MAIN_SEQUENCE_CLASSES);
      mass = drawMass(starClass);
    }
    const star = makeStar(starClass, mass);
    if (i === 0) {
      const close = rng.chance(params.closeCompanionChance);
      const separation = logRange(
        close ? params.closeCompanionSeparation : params.wideCompanionSeparation,
      );
      companions.push({ ...star, separation, close });
    } else {
      const [min, max] = params.wideCompanionSeparation;
      const inner = Math.max(min, (companions[0]?.separation ?? min) * 5);
      companions.push({
        ...star,
        separation: logRange([inner, Math.max(max, inner) * 5]),
        close: false,
      });
    }
  }

  const centralBrightness =
    primary.brightness +
    companions.filter((c) => c.close).reduce((sum, c) => sum + c.brightness, 0);
  return {
    primary,
    companions,
    centralBrightness,
    habitableZone: habitableZoneFor(centralBrightness, params),
  };
}
