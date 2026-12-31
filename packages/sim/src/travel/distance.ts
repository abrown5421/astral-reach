// In-system distances and what a trip costs (AR-0148; travel.md, 0017, 0062 92c).
//
// Bodies circle at their orbit distance; a moon's is from its planet. A trip between two bodies is
// the gap between their orbits around the stars, plus the legs out from and in to a planet for
// moons; a vessel holding near the stars starts there. NT-8 buys speed at the AU table's price
// (A.R.I. Standard Navigation, the ceiling: a Route can only lower it, E22); the Conventional
// Thrusters always get there with no NT-8, slowly.

import type { Body } from '../space/index.js';
import type { GameDuration } from '../time/index.js';
import { tuning } from '../tuning/index.js';

interface Place {
  /** The body circling the stars: the body itself, or a moon's planet. */
  readonly around: string;
  readonly orbit: number;
  /** A moon's distance from its planet; 0 for anything else. */
  readonly offset: number;
}

function placeOf(bodies: readonly Body[], id: string): Place {
  const body = bodies.find((b) => b.id === id);
  if (body === undefined) throw new Error(`No body ${id}.`);
  if (body.parentId === null) return { around: body.id, orbit: body.orbit, offset: 0 };
  const parent = bodies.find((b) => b.id === body.parentId);
  if (parent === undefined) throw new Error(`No body ${body.parentId}.`);
  return { around: parent.id, orbit: parent.orbit, offset: body.orbit };
}

/** The trip in AU from where the vessel is (a body, or null: near the stars) to a body. */
export function tripAu(bodies: readonly Body[], from: string | null, to: string): number {
  const end = placeOf(bodies, to);
  if (from === null) return end.orbit + end.offset;
  const start = placeOf(bodies, from);
  if (start.around === end.around) return Math.abs(start.offset - end.offset);
  return start.offset + Math.abs(start.orbit - end.orbit) + end.offset;
}

/** NT-8 for a trip at the AU table's price (A.R.I. Standard Navigation; travel.md). */
export function tableCost(au: number): number {
  const table = tuning.travel.nt8Table.value;
  for (const [below, kg] of table) if (au < below) return kg;
  return (table.at(-1) as readonly [number, number])[1];
}

/** How long a trip takes on NT-8: getting under way, then about 75% of light speed. */
export function nt8Time(au: number): GameDuration {
  const { perAu, underWay } = tuning.travel.nt8Speed.value;
  return (underWay + au * perAu) as GameDuration;
}

/** How long a trip takes on the Conventional Thrusters: about 1–3 real days across a system. */
export function thrusterTime(au: number): GameDuration {
  const { perAu, least, most } = tuning.travel.thrusters.value;
  return Math.min(most, Math.max(least, au * perAu)) as GameDuration;
}
