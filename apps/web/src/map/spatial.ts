// A uniform grid over a map's objects (AR-0059): finding what's in a rectangle (to draw only
// what's visible) and what's under the pointer (hit testing) without scanning every object.
import type { Point, Rect } from './camera';

export interface MapObject {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  /** World units; drawn and hit at least `minScreenRadius` pixels wide. */
  readonly radius: number;
  /** Read out in the list alternative and on hover. */
  readonly label: string;
}

export class SpatialIndex<T extends MapObject = MapObject> {
  private readonly cells = new Map<string, T[]>();
  readonly maxRadius: number;

  constructor(
    readonly objects: readonly T[],
    readonly cellSize: number,
  ) {
    let maxRadius = 0;
    for (const object of objects) {
      maxRadius = Math.max(maxRadius, object.radius);
      const key = this.key(this.cell(object.x), this.cell(object.y));
      const list = this.cells.get(key);
      if (list === undefined) this.cells.set(key, [object]);
      else list.push(object);
    }
    this.maxRadius = maxRadius;
  }

  private cell(v: number): number {
    return Math.floor(v / this.cellSize);
  }

  private key(cx: number, cy: number): string {
    return `${cx},${cy}`;
  }

  /** Objects whose centers lie in `rect` grown by `margin` (world units), in index order. */
  query(rect: Rect, margin = this.maxRadius): T[] {
    const minCx = this.cell(rect.minX - margin);
    const maxCx = this.cell(rect.maxX + margin);
    const minCy = this.cell(rect.minY - margin);
    const maxCy = this.cell(rect.maxY + margin);
    const found: T[] = [];
    // A view wider than the whole map: scanning the objects beats scanning empty cells.
    if ((maxCx - minCx + 1) * (maxCy - minCy + 1) > this.cells.size) {
      for (const o of this.objects) if (inside(o, rect, margin)) found.push(o);
      return found;
    }
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cy = minCy; cy <= maxCy; cy++) {
        for (const o of this.cells.get(this.key(cx, cy)) ?? []) {
          if (inside(o, rect, margin)) found.push(o);
        }
      }
    }
    return found;
  }

  /**
   * The object under `point` (world units): the nearest whose radius, or `minRadius` if larger,
   * reaches it. Later objects win ties, as they're drawn on top.
   */
  hitTest(point: Point, minRadius = 0): T | null {
    const reach = Math.max(this.maxRadius, minRadius);
    const near = this.query({ minX: point.x, minY: point.y, maxX: point.x, maxY: point.y }, reach);
    let best: T | null = null;
    let bestDistance = Infinity;
    for (const o of near) {
      const d = Math.hypot(o.x - point.x, o.y - point.y);
      if (d <= Math.max(o.radius, minRadius) && d <= bestDistance) {
        best = o;
        bestDistance = d;
      }
    }
    return best;
  }
}

function inside(o: MapObject, rect: Rect, margin: number): boolean {
  return (
    o.x >= rect.minX - margin &&
    o.x <= rect.maxX + margin &&
    o.y >= rect.minY - margin &&
    o.y <= rect.maxY + margin
  );
}
