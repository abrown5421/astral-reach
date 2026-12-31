// Where the system map draws things (AR-0143). The map is a diagram, not to scale: the star sits at
// the center, planets, belts and comets on evenly spaced circles in order of their orbit (real
// orbits range from a few hundredths of an AU to dozens, which no scale shows readably), moons in a
// small ring around their planet. Each body's angle comes from its ID, so it stays put between
// visits. The panel gives each body's real orbit.
import type { KnownBody, KnownSystem } from '@astral-reach/sim';
import type { MapObject, Rect } from '../map';

/** World units between neighboring orbits, and the gap left around the star. */
const ORBIT_STEP = 50;
const STAR_GAP = 60;
const STAR_RADIUS = 18;
const MOON_RING = 16;
const MOON_STEP = 7;
const MARGIN = 40;

export type SystemObjectKind = 'star' | 'vessel' | KnownBody['kind'];

export interface SystemObject extends MapObject {
  readonly kind: SystemObjectKind;
  /** The body's ID; null for the star and the vessel. */
  readonly bodyId: string | null;
  /** The text drawn beside it: a body's name or designation. */
  readonly tag: string;
  /** How far from the star its orbit circle is drawn, for planets, belts and comets. */
  readonly orbitRadius: number | null;
}

export interface SystemLayout {
  readonly objects: readonly SystemObject[];
  readonly bounds: Rect;
}

/** A stable angle (radians) from an ID: the same body always sits at the same place. */
export function angleOf(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  // A final mix, so IDs that differ in one character land far apart.
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return ((hash >>> 0) / 2 ** 32) * Math.PI * 2;
}

/** How a body is named on the map and in lists: its name beside its designation, or the designation. */
export function bodyTitle(body: Pick<KnownBody, 'name' | 'designation'>): string {
  return body.name === null ? body.designation : `${body.name} (${body.designation})`;
}

function sizeOf(body: KnownBody): number {
  if (body.kind === 'belt') return 5;
  if (body.kind === 'comet') return 2;
  return Math.min(14, 3 + 2.5 * Math.sqrt(body.radius));
}

/** Where the vessel is in a system: at a body, or holding near the star (null). */
export interface VesselSpot {
  readonly bodyId: string | null;
}

/**
 * The map's objects for one system: the star, every known body, and the vessel if it's here (at
 * its body, or near the star while holding there or under way).
 */
export function systemLayout(system: KnownSystem, vessel: VesselSpot | null): SystemLayout {
  const star = system.stars[0];
  const objects: SystemObject[] = [
    {
      id: 'star',
      kind: 'star',
      bodyId: null,
      x: 0,
      y: 0,
      radius: STAR_RADIUS,
      label: `${star?.designation ?? system.code}, the star`,
      tag: star?.designation ?? system.code,
      orbitRadius: null,
    },
  ];
  const placed = new Map<string, { x: number; y: number }>();
  const moonsSeen = new Map<string, number>();
  let extent = STAR_GAP;
  // Planets, belts and comets first, so moons can find their planet.
  const ordered = [...system.bodies].sort(
    (a, b) =>
      Number(a.parentId !== null) - Number(b.parentId !== null) ||
      (a.parentId === null ? a.orbit - b.orbit : 0),
  );
  let rank = 0;
  for (const body of ordered) {
    const title = bodyTitle(body);
    if (body.parentId === null) {
      const orbitRadius = STAR_GAP + ORBIT_STEP * rank;
      rank += 1;
      const angle = angleOf(body.id);
      const point = { x: Math.cos(angle) * orbitRadius, y: Math.sin(angle) * orbitRadius };
      placed.set(body.id, point);
      extent = Math.max(extent, orbitRadius);
      objects.push({
        id: body.id,
        kind: body.kind,
        bodyId: body.id,
        ...point,
        radius: sizeOf(body),
        label: `${title}, ${body.kind}`,
        tag: body.name ?? body.designation,
        orbitRadius,
      });
      continue;
    }
    const parent = placed.get(body.parentId) ?? { x: 0, y: 0 };
    const n = moonsSeen.get(body.parentId) ?? 0;
    moonsSeen.set(body.parentId, n + 1);
    const ring = MOON_RING + MOON_STEP * n;
    const angle = angleOf(body.id);
    const point = { x: parent.x + Math.cos(angle) * ring, y: parent.y + Math.sin(angle) * ring };
    extent = Math.max(extent, Math.hypot(point.x, point.y));
    objects.push({
      id: body.id,
      kind: body.kind,
      bodyId: body.id,
      ...point,
      radius: sizeOf(body),
      label: `${title}, moon`,
      tag: body.name ?? body.designation,
      orbitRadius: null,
    });
  }
  if (vessel !== null) {
    const at = vessel.bodyId === null ? undefined : objects.find((o) => o.bodyId === vessel.bodyId);
    objects.push({
      id: 'vessel',
      kind: 'vessel',
      bodyId: null,
      x: at === undefined ? 0 : at.x + at.radius + 10,
      y: at === undefined ? -(STAR_RADIUS + 22) : at.y - at.radius - 10,
      radius: 6,
      label: 'Your vessel',
      tag: 'Vessel',
      orbitRadius: null,
    });
  }
  const reach = extent + MARGIN;
  return { objects, bounds: { minX: -reach, minY: -reach, maxX: reach, maxY: reach } };
}
