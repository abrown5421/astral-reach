# AR-0138 — Scan point puzzle

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0134](done/AR-0134-survey-levels.md) |
| Canon | [0078](../lore/decisions/0078-puzzle-layers.md) (98a), [0100](../lore/decisions/0100-surveying-details.md) (S4), [0067](../lore/decisions/0067-hands-on-play.md) |
| Branch | `feat-ar-0138-scan-point-puzzle` |
| PR | |

## Context

During a detailed or ground survey, the player can triangulate deposits with a budget of scan points.

## Requirements

1. Starting a detailed or ground survey grants a **scan point budget** (about 5–8) for that body.
2. A `PlaceScan` command: a plot on the body's region map and a **band** (metals, volatiles, biological, exotic); runs as a short task (~15–30 min).
3. The reading: **signal strength** falling off with distance from deposits in that band, plus noise seeded per scan; department level and Signature Profiles lower noise.
4. Hidden seams, small rare deposits and anomalies give signals only here.
5. Readings are stored as results (inputs and value) so the board can be redrawn.
6. The puzzle is optional; the survey's baseline estimates stand without it.
7. Numbers are provisional entries in the tuning module tagged **Q105** (AR-0004).
8. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Readings fall off with distance and carry seeded noise.
- [ ] Budgets are enforced.
- [ ] The baseline survey result is unaffected by skipping the puzzle.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Core Samples (AR-0139).

## Notes

Server-checked and asynchronous (design rule 12); no hidden value reaches the client.
