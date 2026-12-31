# AR-0144 — Scan map UI

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0138](done/AR-0138-scan-point-puzzle.md), [AR-0139](done/AR-0139-core-samples-and-payoff.md), [AR-0140](done/AR-0140-survey-charts-and-signature-profiles.md), [AR-0059](done/AR-0059-map-foundation.md) |
| Canon | [0078](../lore/decisions/0078-puzzle-layers.md) (98a), [0100](../lore/decisions/0100-surveying-details.md) (S4, S5), [0092](../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0144-scan-map-ui` |
| PR | |

## Context

The scan puzzle needs a board: the body's regions and plots, where scans go and what they read.

## Requirements

1. A scan board for a body: regions and plots, remaining scan points, band picker.
2. Placed scans show their readings (strength by color and number); repeated spots show each reading.
3. Core Sample action with a clear "uses one scan point" note; results marked on the board.
4. Signature Profile effects shown ("noise reduced").
5. Keyboard usable; accessibility baseline (0092).

## Acceptance criteria

- [ ] All puzzle actions work from the board.
- [ ] Readings match the sim.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `survey-ready`, place scans, triangulate, take a Core Sample.

## Out of scope

- Other puzzle boards (their epics).

## Notes

Keep it readable without color alone (numbers on every reading).
