# AR-0059 — Map foundation

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Done |
| Size | M |
| Depends on | [AR-0050](AR-0050-base-ui-components.md) |
| Canon | [0001](../../lore/decisions/0001-browser-2d-client.md), [0092](../../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0059-map-foundation` |
| PR | [#66](https://github.com/abrown5421/astral-reach/pull/66) |

## Context

The system, sector and galaxy maps (and later the battle viewer) share one 2D map component.

## Requirements

1. A map component drawing on Canvas 2D (or SVG for small maps) with pan, zoom (mouse, trackpad and keyboard), and limits.
2. Draws only what's visible, so large maps stay fast.
3. Hit testing for clicks and hover on drawn objects, with a callback API for selection.
4. An accessible alternative: a keyboard-navigable list of the map's selectable objects alongside the canvas.
5. Respects reduced motion (no animated pans when set).
6. A demo page in the dev build with many stand-in objects.

## Acceptance criteria

- [x] Pan and zoom work by mouse, trackpad and keyboard.
- [x] Thousands of stand-in objects stay smooth.
- [x] Clicks select the right object.
- [x] The list alternative selects the same objects.

## Test plan

**Automated:**
- Unit tests for coordinate math and hit testing.

**Manual:**
- Browser: run the web app locally against the local API and check the screens described.

## Out of scope

- The actual maps (E13 and later).

## Notes

No map or canvas library; 0001 allows one later only through a new decision.

Built with: `apps/web/src/map/` holds the shared map. There is no library (0001).
- `camera.ts` does the pure coordinate math: world and screen conversion, pan, zoom about a point, clamping and fit.
- `spatial.ts` is a uniform grid. It finds what's in view (so each frame draws only that) and what's under the pointer (the nearest hit, with a minimum radius so small objects are easy to click).
- `MapView` draws on Canvas 2D at the device pixel ratio, using colors from the design tokens.
  - Mouse: drag pans; the wheel or a trackpad pinch zooms about the pointer.
  - Keyboard: arrows pan (Shift for bigger steps), + and − zoom, 0 shows everything, Enter selects the object nearest the center, Escape clears.
  - Hover shows a label.
  - Beside the canvas is the list alternative: the objects in view, sorted by label, up to `listLimit` (100). Arrow keys move through it. Choosing one selects it and centers the map, animated unless reduced motion is on.
- Default zoom limits: the whole map in 100 px at the least, and a thousandth of it across about 1,000 px at the most. Each map can set its own.
- The demo at `/dev/map` (dev builds only) shows 5,000 seeded stand-ins. On the walk, panning with all of them in view ran at 8.3 ms a frame.
- Touch gestures beyond the trackpad aren't handled: phones and tablets are a future item (0092).
