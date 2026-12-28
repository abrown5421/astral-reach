# AR-0378 — Cold Steel UI parts

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0377](done/AR-0377-cold-steel-tokens-and-fonts.md), [AR-0050](done/AR-0050-base-ui-components.md) |
| Canon | [0092](../lore/decisions/0092-web-client-conventions.md); the visual identity decision (AR-0377) |
| Branch | `feat-ar-0378-cold-steel-ui-parts` |
| PR | — |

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

- [ ] Every part renders in the new style in the dev gallery, keyboard focus stays visible, and the existing component tests pass.
- [ ] The dispatch part renders with its seal, heading, reference and body.

## Test plan

**Automated:**
- Component tests for the new button variant and the dispatch part; existing tests unchanged in behavior.

**Manual:**
- Walk the dev gallery headless and compare screenshots.

## Out of scope

- Using the dispatch for real A.R.I. Orders (their epic).

## Notes

Part of the Cold Steel design epic (design round of 2026-12-28).
