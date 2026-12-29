// Catalog designations (AR-0075, 0054): A.R.I.'s catalog name for every star and body, derived
// from IDs alone, so they never need storing and never collide within a galaxy.
//
// A star's code is three letters for its sector and a number for its place in the sector, like
// BRT-4471: both come from one-to-one scrambles of the grid position, so they look like catalog
// numbers but two systems can never share one. The letters have no vowels, so a code can't spell a
// word. Planets are lettered from the star outward (b, c, d…; belts skip a letter), moons take
// Roman numerals (b-I, b-II), belts and comets are numbered (Belt 1, Comet 1). Stars in a multiple
// system add A, B, C.

import { allBodies, type PlanetarySystem } from './bodies.js';
import { sectorGridHalfWidth } from './sectors.js';
import type { ShapeParams } from './shape.js';
import type { SystemStars } from './stellar.js';

/** Consonants only (no K, Q, W or Y either), so three letters never spell a word. */
export const DESIGNATION_LETTERS = 'BCDFGHJLMNPRSTVXZ';

const SYSTEM_ID = /^s-(\d+)-(\d+):(\d+)-(\d+):(\d+)$/;

/** The star code for a system ID, like `BRT-4471`. Throws on an ID outside the grid. */
export function starCode(params: ShapeParams, systemId: string): string {
  const match = SYSTEM_ID.exec(systemId);
  if (!match) throw new Error(`not a system ID: ${systemId}`);
  const [column, row, lx, ly, index] = match.slice(1).map(Number) as [
    number,
    number,
    number,
    number,
    number,
  ];
  const side = sectorGridHalfWidth(params) * 2;
  const perSector = Math.round(params.sectorSize / params.subCellSize);
  const stars = params.starsPerSubCellAtPeak;
  if (column >= side || row >= side || lx >= perSector || ly >= perSector || index >= stars) {
    throw new Error(`system ID outside the grid: ${systemId}`);
  }

  const base = DESIGNATION_LETTERS.length;
  const letterSpace = base ** 3;
  if (side * side > letterSpace) throw new Error('too many sectors for three-letter codes');
  let sector = scramble(row * side + column, letterSpace);
  let letters = '';
  for (let i = 0; i < 3; i++) {
    letters = (DESIGNATION_LETTERS[sector % base] ?? '') + letters;
    sector = Math.floor(sector / base);
  }

  const numberSpace = perSector * perSector * stars;
  const digits = Math.max(4, String(numberSpace - 1).length);
  const place = scramble((ly * perSector + lx) * stars + index, numberSpace);
  return `${letters}-${String(place).padStart(digits, '0')}`;
}

/** Designations for a system's stars: the code alone for a single star, else code A, B, C. */
export function starDesignations(code: string, stars: SystemStars): string[] {
  if (stars.companions.length === 0) return [code];
  return [stars.primary, ...stars.companions].map(
    (_, i) => `${code} ${String.fromCharCode(65 + i)}`,
  );
}

/** Designations for every body in a system, by body ID. */
export function bodyDesignations(code: string, system: PlanetarySystem): Map<string, string> {
  const out = new Map<string, string>();
  // Bodies come nearest first; planets take the next letter, belts and comets count on their own.
  let letter = 0;
  let belts = 0;
  for (const body of system.bodies) {
    if (body.type === 'asteroid-belt') {
      belts++;
      out.set(body.id, `${code} Belt ${String(belts)}`);
      continue;
    }
    if (body.type === 'comet') {
      out.set(body.id, `${code} Comet ${body.id.slice(1)}`);
      continue;
    }
    // 'b' is the first planet: 'a' would be the star, as in real catalogs.
    const planet = `${code} ${planetLetter(letter)}`;
    letter++;
    out.set(body.id, planet);
    body.moons.forEach((moon, i) => out.set(moon.id, `${planet}-${roman(i + 1)}`));
  }
  if (out.size !== allBodies(system).length) throw new Error('a body has no designation');
  return out;
}

/** b, c, … z, then ba, bb, … (never needed with 12 planets at most, but always defined). */
function planetLetter(index: number): string {
  const letters = 'bcdefghijklmnopqrstuvwxyz';
  const first = letters[index % letters.length] ?? 'b';
  return index < letters.length
    ? first
    : `${planetLetter(Math.floor(index / letters.length) - 1)}${first}`;
}

export function roman(n: number): string {
  if (!Number.isInteger(n) || n < 1) throw new Error(`no Roman numeral for ${String(n)}`);
  const table: [number, string][] = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rest = n;
  let out = '';
  for (const [value, symbol] of table) {
    while (rest >= value) {
      out += symbol;
      rest -= value;
    }
  }
  return out;
}

/** A one-to-one shuffle of 0 … size − 1: an affine map with a multiplier coprime to size. */
function scramble(n: number, size: number): number {
  let a = Math.floor(size * 0.6180339887) | 1;
  while (gcd(a, size) !== 1) a += 2;
  const b = Math.floor(size * 0.3819660113);
  return (a * n + b) % size;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}
