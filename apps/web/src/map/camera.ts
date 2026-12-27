// Map coordinates (AR-0059). A map has world coordinates (whatever its objects use) and a camera:
// the world point at the center of the viewport and a zoom (screen pixels per world unit). Pure
// functions, so the math is tested without a canvas.

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Rect {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export interface Viewport {
  /** CSS pixels. */
  readonly width: number;
  readonly height: number;
}

export interface Camera {
  /** The world point at the viewport's center. */
  readonly x: number;
  readonly y: number;
  /** Screen pixels per world unit. */
  readonly zoom: number;
}

export interface CameraLimits {
  readonly minZoom: number;
  readonly maxZoom: number;
  /** The camera's center stays inside these world bounds. */
  readonly bounds: Rect;
}

export function worldToScreen(camera: Camera, viewport: Viewport, p: Point): Point {
  return {
    x: (p.x - camera.x) * camera.zoom + viewport.width / 2,
    y: (p.y - camera.y) * camera.zoom + viewport.height / 2,
  };
}

export function screenToWorld(camera: Camera, viewport: Viewport, p: Point): Point {
  return {
    x: (p.x - viewport.width / 2) / camera.zoom + camera.x,
    y: (p.y - viewport.height / 2) / camera.zoom + camera.y,
  };
}

/** The world rectangle the viewport shows. */
export function visibleRect(camera: Camera, viewport: Viewport): Rect {
  const halfW = viewport.width / 2 / camera.zoom;
  const halfH = viewport.height / 2 / camera.zoom;
  return {
    minX: camera.x - halfW,
    minY: camera.y - halfH,
    maxX: camera.x + halfW,
    maxY: camera.y + halfH,
  };
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function clampCamera(camera: Camera, limits: CameraLimits): Camera {
  return {
    x: clamp(camera.x, limits.bounds.minX, limits.bounds.maxX),
    y: clamp(camera.y, limits.bounds.minY, limits.bounds.maxY),
    zoom: clamp(camera.zoom, limits.minZoom, limits.maxZoom),
  };
}

/** Moves the camera by a drag of (dx, dy) screen pixels: the world follows the pointer. */
export function panBy(camera: Camera, dx: number, dy: number, limits: CameraLimits): Camera {
  return clampCamera(
    { ...camera, x: camera.x - dx / camera.zoom, y: camera.y - dy / camera.zoom },
    limits,
  );
}

/** Zooms by `factor` keeping the world point under `anchor` (screen) where it is. */
export function zoomAt(
  camera: Camera,
  viewport: Viewport,
  anchor: Point,
  factor: number,
  limits: CameraLimits,
): Camera {
  const zoom = clamp(camera.zoom * factor, limits.minZoom, limits.maxZoom);
  const before = screenToWorld(camera, viewport, anchor);
  const scaled = { ...camera, zoom };
  const after = screenToWorld(scaled, viewport, anchor);
  return clampCamera(
    { zoom, x: camera.x + (before.x - after.x), y: camera.y + (before.y - after.y) },
    limits,
  );
}

/** A camera that shows all of `rect` in the viewport, within the limits. */
export function fitRect(rect: Rect, viewport: Viewport, limits: CameraLimits): Camera {
  const w = Math.max(rect.maxX - rect.minX, 1e-9);
  const h = Math.max(rect.maxY - rect.minY, 1e-9);
  return clampCamera(
    {
      x: (rect.minX + rect.maxX) / 2,
      y: (rect.minY + rect.maxY) / 2,
      zoom: Math.min(viewport.width / w, viewport.height / h),
    },
    limits,
  );
}

/** The wheel's zoom factor: pinch gestures arrive as ctrl+wheel with small deltas. */
export function wheelZoomFactor(deltaY: number, deltaMode: number): number {
  const pixels = deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 400 : deltaY;
  return Math.exp(-clamp(pixels, -100, 100) * 0.0025);
}
