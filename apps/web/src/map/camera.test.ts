import { describe, expect, it } from 'vitest';
import {
  clampCamera,
  fitRect,
  panBy,
  screenToWorld,
  visibleRect,
  wheelZoomFactor,
  worldToScreen,
  zoomAt,
  type CameraLimits,
} from './camera';

const viewport = { width: 800, height: 600 };
const limits: CameraLimits = {
  minZoom: 0.1,
  maxZoom: 10,
  bounds: { minX: 0, minY: 0, maxX: 1000, maxY: 1000 },
};
const camera = { x: 500, y: 500, zoom: 2 };

describe('map coordinates', () => {
  it('converts between world and screen both ways', () => {
    expect(worldToScreen(camera, viewport, { x: 500, y: 500 })).toEqual({ x: 400, y: 300 });
    expect(worldToScreen(camera, viewport, { x: 510, y: 490 })).toEqual({ x: 420, y: 280 });
    for (const p of [
      { x: 0, y: 0 },
      { x: 123.5, y: 987.25 },
    ]) {
      const back = screenToWorld(camera, viewport, worldToScreen(camera, viewport, p));
      expect(back.x).toBeCloseTo(p.x);
      expect(back.y).toBeCloseTo(p.y);
    }
  });

  it('knows the world rectangle in view', () => {
    expect(visibleRect(camera, viewport)).toEqual({ minX: 300, minY: 350, maxX: 700, maxY: 650 });
  });

  it('pans with the pointer and stays inside the bounds', () => {
    expect(panBy(camera, 20, -10, limits)).toEqual({ x: 490, y: 505, zoom: 2 });
    expect(panBy(camera, 5000, 0, limits).x).toBe(0);
  });

  it('zooms about the anchor, keeping the world point under it, within the zoom limits', () => {
    const anchor = { x: 100, y: 50 };
    const before = screenToWorld(camera, viewport, anchor);
    const zoomed = zoomAt(camera, viewport, anchor, 2, limits);
    expect(zoomed.zoom).toBe(4);
    const after = screenToWorld(zoomed, viewport, anchor);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
    expect(zoomAt(camera, viewport, anchor, 100, limits).zoom).toBe(10);
    expect(zoomAt(camera, viewport, anchor, 0.0001, limits).zoom).toBe(0.1);
  });

  it('clamps a camera and fits a rectangle', () => {
    expect(clampCamera({ x: -5, y: 2000, zoom: 50 }, limits)).toEqual({ x: 0, y: 1000, zoom: 10 });
    expect(fitRect({ minX: 0, minY: 0, maxX: 400, maxY: 100 }, viewport, limits)).toEqual({
      x: 200,
      y: 50,
      zoom: 2,
    });
  });

  it('turns wheel and pinch deltas into zoom factors, in and out, bounded per event', () => {
    expect(wheelZoomFactor(-100, 0)).toBeGreaterThan(1);
    expect(wheelZoomFactor(100, 0)).toBeLessThan(1);
    expect(wheelZoomFactor(3, 1)).toBeCloseTo(wheelZoomFactor(48, 0));
    expect(wheelZoomFactor(10_000, 0)).toBeCloseTo(wheelZoomFactor(100, 0));
    expect(wheelZoomFactor(0, 0)).toBe(1);
  });
});
