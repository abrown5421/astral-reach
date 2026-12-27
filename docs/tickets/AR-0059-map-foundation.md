# AR-0059 — Map foundation

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0050](done/AR-0050-base-ui-components.md) |
| Canon | [0001](../lore/decisions/0001-browser-2d-client.md), [0092](../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0059-map-foundation` |
| PR | |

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

- [ ] Pan and zoom work by mouse, trackpad and keyboard.
- [ ] Thousands of stand-in objects stay smooth.
- [ ] Clicks select the right object.
- [ ] The list alternative selects the same objects.

## Test plan

**Automated:**
- Unit tests for coordinate math and hit testing.

**Manual:**
- Browser: run the web app locally against the local API and check the screens described.

## Out of scope

- The actual maps (E13 and later).

## Notes

No map or canvas library; 0001 allows one later only through a new decision.
