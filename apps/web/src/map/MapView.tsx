// The shared 2D map (AR-0059; 0001, 0092). The system, sector and galaxy maps (and later the
// battle viewer) are all this component with different objects and drawing. No map or canvas
// library (0001).
//
// - Canvas 2D, sized for the screen's pixel ratio. Each frame draws only the objects in view,
//   found through a spatial grid, so thousands of objects stay smooth.
// - Pan by dragging; zoom with the wheel or a trackpad pinch, about the pointer. From the
//   keyboard (the map takes focus): arrows pan, + and - zoom, 0 shows everything, Enter selects
//   the object nearest the center, Escape clears the selection.
// - Clicks and hover hit-test the drawn objects; `onSelect` and `onHover` report them.
// - Beside the canvas, a list of the selectable objects in view: the keyboard and screen reader
//   alternative. Choosing one selects it and centers the map on it (animated unless the player
//   prefers reduced motion).
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { useMediaQuery } from '../app/media';
import {
  fitRect,
  panBy,
  screenToWorld,
  visibleRect,
  wheelZoomFactor,
  worldToScreen,
  zoomAt,
  type Camera,
  type CameraLimits,
  type Point,
  type Rect,
  type Viewport,
} from './camera';
import { SpatialIndex, type MapObject } from './spatial';
import styles from './MapView.module.css';

/** Objects are drawn and hit at least this wide (CSS pixels), however far out the zoom is. */
const MIN_SCREEN_RADIUS = 3;
/** Clicks hit objects within this many pixels, so small ones are easy to pick. */
const HIT_SLOP = 6;
/** A press that moves less than this is a click, not a drag. */
const CLICK_DISTANCE = 4;
const CENTER_ANIMATION_MS = 300;
/** By default the whole map can shrink to 100 pixels across… */
const DEFAULT_MIN_ZOOM_PIXELS = 100;
/** …and grow until a thousandth of it fills about 1,000 pixels. */
const DEFAULT_MAX_ZOOM_PIXELS = 1_000_000;

export interface DrawInfo {
  readonly screen: Point;
  /** On-screen radius (CSS pixels). */
  readonly radius: number;
  readonly selected: boolean;
  readonly hovered: boolean;
}

export interface MapColors {
  readonly background: string;
  readonly object: string;
  readonly selected: string;
  readonly hovered: string;
}

export type DrawObject<T extends MapObject> = (
  ctx: CanvasRenderingContext2D,
  object: T,
  info: DrawInfo,
  colors: MapColors,
) => void;

/**
 * Drawn under the objects each frame: orbits, routes, borders. `toScreen` maps a world point to
 * the screen; `zoom` is screen pixels per world unit.
 */
export type DrawUnderlay = (
  ctx: CanvasRenderingContext2D,
  toScreen: (point: Point) => Point,
  zoom: number,
  colors: MapColors,
) => void;

export interface MapViewProps<T extends MapObject> {
  /** The map's accessible name: "Sector map". */
  readonly label: string;
  readonly objects: readonly T[];
  /** The world area the map covers; the camera's center stays inside it. */
  readonly bounds: Rect;
  /** Screen pixels per world unit; by default the whole map fits in 100 pixels at the least. */
  readonly minZoom?: number;
  /** By default, a thousandth of the map fills about 1,000 pixels at the most. */
  readonly maxZoom?: number;
  readonly selectedId: string | null;
  readonly onSelect: (object: T | null) => void;
  readonly onHover?: (object: T | null) => void;
  /** How to draw one object; a filled circle by default. */
  readonly draw?: DrawObject<T>;
  /** What to draw under the objects (the system map's orbits, AR-0143). */
  readonly underlay?: DrawUnderlay;
  /** The most objects the list alternative shows at once. */
  readonly listLimit?: number;
}

export const drawCircle: DrawObject<MapObject> = (ctx, _object, info, colors) => {
  ctx.beginPath();
  ctx.arc(info.screen.x, info.screen.y, info.radius, 0, Math.PI * 2);
  ctx.fillStyle = info.selected ? colors.selected : colors.object;
  ctx.fill();
  if (info.selected || info.hovered) {
    ctx.beginPath();
    ctx.arc(info.screen.x, info.screen.y, info.radius + 4, 0, Math.PI * 2);
    ctx.strokeStyle = info.selected ? colors.selected : colors.hovered;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
};

/** The map's colors come from the design tokens (0092), so they follow the theme. */
function readColors(element: Element): MapColors {
  const style = getComputedStyle(element);
  const token = (name: string) => style.getPropertyValue(name).trim();
  return {
    background: token('--color-bg-0'),
    object: token('--color-text-muted'),
    selected: token('--color-focus'),
    hovered: token('--color-accent'),
  };
}

export function MapView<T extends MapObject>({
  label,
  objects,
  bounds,
  minZoom,
  maxZoom,
  selectedId,
  onSelect,
  onHover,
  draw = drawCircle as DrawObject<T>,
  underlay,
  listLimit = 100,
}: MapViewProps<T>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [viewport, setViewport] = useState<Viewport | null>(null);
  const [camera, setCamera] = useState<Camera | null>(null);
  const [hovered, setHovered] = useState<{ object: T; at: Point } | null>(null);
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const drag = useRef<{ last: Point; moved: number } | null>(null);
  const animation = useRef<number | null>(null);
  const helpId = useId();

  const span = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY, 1e-9);
  const limits: CameraLimits = useMemo(
    () => ({
      bounds,
      minZoom: minZoom ?? DEFAULT_MIN_ZOOM_PIXELS / span,
      maxZoom: maxZoom ?? DEFAULT_MAX_ZOOM_PIXELS / span,
    }),
    [bounds, minZoom, maxZoom, span],
  );
  const index = useMemo(() => new SpatialIndex(objects, span / 64), [objects, span]);

  // Track the canvas's size; the first measurement fits the whole map.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    const measure = () => {
      const { width, height } = canvas.getBoundingClientRect();
      if (width > 0 && height > 0) setViewport({ width, height });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  const view = viewport !== null && camera === null ? fitRect(bounds, viewport, limits) : camera;

  // Draw the visible objects once per change.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null || viewport === null || view === null) return;
    const frame = requestAnimationFrame(() => {
      const ctx = canvas.getContext('2d');
      if (ctx === null) return;
      const ratio = window.devicePixelRatio || 1;
      const width = Math.round(viewport.width * ratio);
      const height = Math.round(viewport.height * ratio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const colors = readColors(canvas);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.fillStyle = colors.background;
      ctx.fillRect(0, 0, viewport.width, viewport.height);
      underlay?.(ctx, (point) => worldToScreen(view, viewport, point), view.zoom, colors);
      const margin = MIN_SCREEN_RADIUS / view.zoom;
      const drawOne = (object: T) =>
        draw(
          ctx,
          object,
          {
            screen: worldToScreen(view, viewport, object),
            radius: Math.max(object.radius * view.zoom, MIN_SCREEN_RADIUS),
            selected: object.id === selectedId,
            hovered: object.id === hovered?.object.id,
          },
          colors,
        );
      // The selection is drawn last, on top of its neighbors.
      let selected: T | null = null;
      for (const object of index.query(visibleRect(view, viewport), index.maxRadius + margin)) {
        if (object.id === selectedId) selected = object;
        else drawOne(object);
      }
      if (selected !== null) drawOne(selected);
    });
    return () => cancelAnimationFrame(frame);
  }, [view, viewport, index, selectedId, hovered, draw, underlay]);

  // Wheel and pinch zoom about the pointer. React's wheel handler is passive, so the page would
  // scroll too; this one isn't.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null || viewport === null) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const box = canvas.getBoundingClientRect();
      const anchor = { x: event.clientX - box.left, y: event.clientY - box.top };
      const factor = wheelZoomFactor(event.deltaY, event.deltaMode);
      setCamera((c) =>
        zoomAt(c ?? fitRect(bounds, viewport, limits), viewport, anchor, factor, limits),
      );
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [viewport, bounds, limits]);

  useEffect(
    () => () => {
      if (animation.current !== null) cancelAnimationFrame(animation.current);
    },
    [],
  );

  function stopAnimation() {
    if (animation.current !== null) cancelAnimationFrame(animation.current);
    animation.current = null;
  }

  function hitAt(point: Point): T | null {
    if (view === null || viewport === null) return null;
    const world = screenToWorld(view, viewport, point);
    return index.hitTest(world, (MIN_SCREEN_RADIUS + HIT_SLOP) / view.zoom);
  }

  function localPoint(event: PointerEvent<HTMLCanvasElement>): Point {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  function hover(object: T | null, at: Point) {
    if ((object?.id ?? null) !== (hovered?.object.id ?? null)) onHover?.(object);
    setHovered(object === null ? null : { object, at });
  }

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0) return;
    stopAnimation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = { last: localPoint(event), moved: 0 };
  }

  function onPointerMove(event: PointerEvent<HTMLCanvasElement>) {
    const at = localPoint(event);
    const current = drag.current;
    if (current === null) {
      hover(hitAt(at), at);
      return;
    }
    const dx = at.x - current.last.x;
    const dy = at.y - current.last.y;
    drag.current = { last: at, moved: current.moved + Math.hypot(dx, dy) };
    if (view !== null) setCamera(panBy(view, dx, dy, limits));
  }

  function onPointerUp(event: PointerEvent<HTMLCanvasElement>) {
    const current = drag.current;
    drag.current = null;
    if (current === null || current.moved >= CLICK_DISTANCE) return;
    onSelect(hitAt(localPoint(event)));
  }

  /** Centers the map on a world point: animated, unless the player prefers reduced motion. */
  function centerOn(target: Point) {
    if (view === null) return;
    stopAnimation();
    const goal = { ...view, x: target.x, y: target.y };
    if (reducedMotion || typeof requestAnimationFrame === 'undefined') {
      setCamera(panBy(goal, 0, 0, limits));
      return;
    }
    const from = view;
    let start: number | null = null;
    const step = (now: number) => {
      start ??= now;
      const t = Math.min(1, (now - start) / CENTER_ANIMATION_MS);
      const ease = 1 - (1 - t) ** 3;
      setCamera(
        panBy(
          { ...from, x: from.x + (goal.x - from.x) * ease, y: from.y + (goal.y - from.y) * ease },
          0,
          0,
          limits,
        ),
      );
      animation.current = t < 1 ? requestAnimationFrame(step) : null;
    };
    animation.current = requestAnimationFrame(step);
  }

  function onKeyDown(event: KeyboardEvent<HTMLCanvasElement>) {
    if (view === null || viewport === null) return;
    const stepPx = (event.shiftKey ? 0.5 : 0.1) * Math.min(viewport.width, viewport.height);
    const center = { x: viewport.width / 2, y: viewport.height / 2 };
    const moves: Record<string, () => Camera> = {
      ArrowLeft: () => panBy(view, stepPx, 0, limits),
      ArrowRight: () => panBy(view, -stepPx, 0, limits),
      ArrowUp: () => panBy(view, 0, stepPx, limits),
      ArrowDown: () => panBy(view, 0, -stepPx, limits),
      '+': () => zoomAt(view, viewport, center, 1.25, limits),
      '=': () => zoomAt(view, viewport, center, 1.25, limits),
      '-': () => zoomAt(view, viewport, center, 0.8, limits),
      '0': () => fitRect(bounds, viewport, limits),
    };
    const move = moves[event.key];
    if (move !== undefined) {
      event.preventDefault();
      stopAnimation();
      setCamera(move());
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const near = nearest(index.query(visibleRect(view, viewport)), view);
      if (near !== null) onSelect(near);
    } else if (event.key === 'Escape' && selectedId !== null) {
      event.preventDefault();
      onSelect(null);
    }
  }

  const inView =
    view === null || viewport === null
      ? []
      : index
          .query(visibleRect(view, viewport), 0)
          .sort((a, b) => a.label.localeCompare(b.label) || a.id.localeCompare(b.id));
  const listed = inView.slice(0, listLimit);

  return (
    <div className={styles.map}>
      <div className={styles.stage}>
        <canvas
          ref={canvasRef}
          className={styles.canvas}
          tabIndex={0}
          role="application"
          aria-roledescription="map"
          aria-label={label}
          aria-describedby={helpId}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (drag.current = null)}
          onPointerLeave={() =>
            drag.current === null && hovered !== null && hover(null, hovered.at)
          }
          onKeyDown={onKeyDown}
          style={{ cursor: hovered !== null ? 'pointer' : 'grab' }}
        />
        {hovered !== null && (
          <span
            className={styles.tooltip}
            style={{ left: hovered.at.x + 12, top: hovered.at.y + 12 }}
            aria-hidden="true"
          >
            {hovered.object.label}
          </span>
        )}
        <p id={helpId} className={styles.help}>
          Drag to pan, scroll to zoom. Keys: arrows pan, + and − zoom, 0 shows everything, Enter
          selects the nearest object, Escape clears the selection.
        </p>
      </div>
      <section className={styles.list} aria-labelledby={`${helpId}-list`}>
        <h3 id={`${helpId}-list`} className={styles.listTitle}>
          In view
        </h3>
        <p className={styles.count}>
          {inView.length > listed.length
            ? `${listed.length} of ${inView.length.toLocaleString('en-US')}; zoom in to narrow`
            : `${inView.length.toLocaleString('en-US')} ${inView.length === 1 ? 'object' : 'objects'}`}
        </p>
        <ul className={styles.items} onKeyDown={moveFocus}>
          {listed.map((object) => (
            <li key={object.id}>
              <button
                type="button"
                className={styles.item}
                aria-pressed={object.id === selectedId}
                onClick={() => {
                  onSelect(object);
                  centerOn(object);
                }}
              >
                {object.label}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** Up and down arrows move between the list's buttons. */
function moveFocus(event: KeyboardEvent<HTMLUListElement>) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  const buttons = [...event.currentTarget.querySelectorAll('button')];
  const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
  const next = buttons[at + (event.key === 'ArrowDown' ? 1 : -1)];
  if (next !== undefined) {
    event.preventDefault();
    next.focus();
  }
}

function nearest<T extends MapObject>(objects: readonly T[], to: Point): T | null {
  let best: T | null = null;
  let distance = Infinity;
  for (const o of objects) {
    const d = Math.hypot(o.x - to.x, o.y - to.y);
    if (d < distance) {
      best = o;
      distance = d;
    }
  }
  return best;
}
