# AR-0378 — Cold Steel UI parts

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Done |
| Size | M |
| Depends on | [AR-0377](AR-0377-cold-steel-tokens-and-fonts.md), [AR-0050](AR-0050-base-ui-components.md) |
| Canon | [0092](../../lore/decisions/0092-web-client-conventions.md); the visual identity decision (AR-0377) |
| Branch | `feat-ar-0378-cold-steel-ui-parts` |
| PR | [#89](https://github.com/abrown5421/astral-reach/pull/89) |

## Context

The base UI parts (AR-0050) carry the look into every screen. They move to the Cold Steel standard.

## Requirements

1. Panels: steel surfaces with standard borders; important panels take clipped corners and engineered detailing (thin dividers, small registration marks), without hurting readability.
2. Buttons: steel by default; an exceptional (gold) variant for significant actions; danger; a minimal secondary; disabled. Tracked uppercase labels in the interface font.
3. Fields, notices, tabs, tables and dialogs follow the standard (inputs on Vacuum 950, silver focus, signal colors for notices).
4. Icons are thin engineered lines (in-house SVG), still paired with text.
5. An A.R.I. dispatch part for A.R.I. communications: the emblem as a gold seal, an A.R.I. heading, a reference number, body text and an optional "Response required" line.
6. Calm motion: short transitions only; nothing animates under reduced motion.
7. The dev gallery shows every part and variant.

## Acceptance criteria

- [x] Every part renders in the new style in the dev gallery, keyboard focus stays visible, and the existing component tests pass.
- [x] The dispatch part renders with its seal, heading, reference and body.

## Test plan

**Automated:**
- Component tests for the new button variant and the dispatch part; existing tests unchanged in behavior.

**Manual:**
- Walk the dev gallery headless and compare screenshots.

## Out of scope

- Using the dispatch for real A.R.I. Orders (their epic).

## Notes

Part of the Cold Steel design epic (design round of 2026-12-28).

Built with: The base UI parts follow Cold Steel (0118):
- **Buttons** are machined steel with two cut corners, in tracked uppercase Oxanium. The default is standard steel. Variants: primary (brighter edge), exceptional (gold, significant actions only), secondary (minimal), danger and ghost.
- **Panels:** standard, framed (cut corners and a gold registration mark) and exceptional (gold trim).
- **Fields** sit on Vacuum 950 with Steel 500 outlines and a silver focus. Tabs, table headers and notice titles use the interface face; table figures use the data face. Dialogs open over a 95% overlay.
- **Icons** are 1.5 px line drawings, one shape per tone.
- **`AriDispatch`** presents A.R.I. communications: the emblem as a gold seal, the Institute's name in Orbitron, the reference and date, the subject and body, and "Response required".
- **The emblem** (`src/brand/Emblem.tsx`, WebP at 64, 160 and 640 px from the developer's artwork) is made here because the dispatch needs it. AR-0379 reuses it.
- Cut corners are drawn on clipped `::before` and `::after` layers, so the element is never clipped and its focus ring always shows.

Walked in headless Chrome: the gallery shows every variant, the icons and the dispatch with no console errors. Keyboard focus on a cut-corner button shows the silver ring.
