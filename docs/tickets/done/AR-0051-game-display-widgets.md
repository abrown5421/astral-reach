# AR-0051 — Game display widgets

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Done |
| Size | M |
| Depends on | [AR-0050](AR-0050-base-ui-components.md), [AR-0003](AR-0003-game-time.md) |
| Canon | [0002](../../lore/decisions/0002-time-model.md), [0013](../../lore/decisions/0013-time-scale.md), [0059](../../lore/decisions/0059-combat.md) (ranges and unknowns), [0092](../../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0051-game-display-widgets` |
| PR | [#53](https://github.com/abrown5421/astral-reach/pull/53) |

## Context

The game shows timers, amounts, uncertain ranges and readouts everywhere. These widgets make them consistent.

## Requirements

1. Timer: shows time remaining in real time and the game-time equivalent, using the sim's time helpers (AR-0003) and the view's "as of" time; tells AR-0058 when it reaches zero.
2. Game date display.
3. Amount with unit (materials, NT behaviors, population), with consistent rounding.
4. Range display for uncertain values ("3–5", "likely frigates", unknowns), as fog of war and survey estimates need.
5. Readout and event list: a list of typed events with time, icon and text.
6. UI text uses glossary terms exactly ([glossary](../../lore/glossary.md)).
7. Meets the accessibility baseline in [0092](../../lore/decisions/0092-web-client-conventions.md): keyboard use with visible focus, WCAG AA contrast, reduced motion respected, no meaning by color alone.

## Acceptance criteria

- [x] Timers count down correctly from a fixed "as of" time in tests.
- [x] Ranges and unknowns render as specified.
- [x] Events render with time and text.

## Test plan

**Automated:**
- Component tests with fixed times.

**Manual:**
- Browser: run the web app locally against the local API and check the screens described.

## Out of scope

- Event text writing (E06 templates).

## Notes

Never compute the game-time ratio in the web app; always use the sim helpers.

Built with: the timer runs on server time (the view's `computedAt` plus the time the browser says has passed since the view arrived), so a wrong browser clock can't shift it; `onDone` fires once per end time. Canon has no schema for uncertain values yet, so `Estimate` (exact, range, likely, unknown) is a web display type; event text comes in from the caller until the E06 templates. The widgets are in the gallery (`/dev/gallery`).
