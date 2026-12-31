# AR-0144 — Scan map UI

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Done |
| Size | L |
| Depends on | [AR-0138](AR-0138-scan-point-puzzle.md), [AR-0139](AR-0139-core-samples-and-payoff.md), [AR-0140](AR-0140-survey-charts-and-signature-profiles.md), [AR-0059](AR-0059-map-foundation.md) |
| Canon | [0078](../../lore/decisions/0078-puzzle-layers.md) (98a), [0100](../../lore/decisions/0100-surveying-details.md) (S4, S5), [0092](../../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0144-scan-map-ui` |
| PR | [#200](https://github.com/abrown5421/astral-reach/pull/200) |

## Context

The scan puzzle needs a board: the body's regions and plots, where scans go and what they read.

## Requirements

1. A scan board for a body: regions and plots, remaining scan points, band picker.
2. Placed scans show their readings (strength by color and number); repeated spots show each reading.
3. Core Sample action with a clear "uses one scan point" note; results marked on the board.
4. Signature Profile effects shown ("noise reduced").
5. Keyboard usable; accessibility baseline (0092).

## Acceptance criteria

- [x] All puzzle actions work from the board.
- [x] Readings match the sim.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `survey-ready`, place scans, triangulate, take a Core Sample.

## Out of scope

- Other puzzle boards (their epics).

## Notes

Keep it readable without color alone (numbers on every reading).

Built with: Scan board (`apps/web/src/system/ScanBoard.tsx`; 0078 98a, 0100 S4 S5, 0092):

- **Board:** the body's plot grid (12 × 8) with region borders, as an ARIA grid of buttons. Every reading shows its number and band initial (M, V, B, E) on its plot, so it reads without color; the shade follows the reading's strength against the strongest so far. A plot read more than once shows its latest reading and "+N"; its label lists every reading. Core Sample results (Core, Vein edge, Off vein) and struck best plots ("Best") are marked on their plots.
- **Keyboard:** one plot is in the tab order; the arrow keys move between plots. The chosen plot and its readings are announced.
- **Actions:** a band picker and Place a Scan Point (Telemetry); Take a Core Sample with "Uses one Scan Point · base time · Science". Both stop when no Scan Points are left; refusals show beside the controls.
- **Noise:** each band's ± noise; a Signature Profile shows as "noise reduced in Volatiles (×0.8)". Struck deposits list their exact amount, region and best plot.
- **Sim:** the scan view gains `bands` (each band's noise and profile factor, from the same function the scans use), `scanDuration` and `sampleDuration`.
- `useSystemCommand` moved to `use-command.ts` so the board and the panel share it.
- Design calls: a Core Sample uses one Scan Point (as the sim already charges); the noise line shows each band's ± value.

Walk (browser, headless Chrome against the local API and web dev server, `fresh-start`; `survey-ready` comes with AR-0145): swept, ran an Orbital Scan and a Detailed Survey of PMG-0445 c (skipping time after each): the board showed 8 Scan Points of 8 and the noise line. Placed Metals scans at (2, 2) and (8, 5) and a Volatiles scan at (5, 3), skipping an hour after each: the plots read 59.9 M, 2.5 M and 0.0 V, with 5 points left. The arrow key moved focus from (2, 2) to (3, 2). A Core Sample at (2, 2) read "vein edge" on the board and in the feed, with 4 points left. No console errors.
