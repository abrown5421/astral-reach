# AR-0138 — Scan point puzzle

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Done |
| Size | L |
| Depends on | [AR-0134](AR-0134-survey-levels.md) |
| Canon | [0078](../../lore/decisions/0078-puzzle-layers.md) (98a), [0100](../../lore/decisions/0100-surveying-details.md) (S4), [0067](../../lore/decisions/0067-hands-on-play.md) |
| Branch | `feat-ar-0138-scan-point-puzzle` |
| PR | [#194](https://github.com/abrown5421/astral-reach/pull/194) |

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
8. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Readings fall off with distance and carry seeded noise.
- [x] Budgets are enforced.
- [x] The baseline survey result is unaffected by skipping the puzzle.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Core Samples (AR-0139).

## Notes

Server-checked and asynchronous (design rule 12); no hidden value reaches the client.

Built with: The scan-point puzzle (`packages/sim/src/survey/board.ts`, `scans.ts`):

- **Board:** plots don't exist yet (E21), so each body with regions gets a seeded 12×8 grid of plots, each in one of its regions (a Voronoi map from one seeded plot per region). The same for every Commander; generated, never stored.
- **Sources:** the body's three largest region deposits as veins (core plot in their region, length, width and direction; the largest reads 100 at its core); up to two hidden sources the baseline misses (hidden seams in metals, small rare deposits and anomalies in exotic); life hotspots on a world with surface life (biological).
- **Bands:** volatiles (gases, ices, tar), exotic (invented materials, Nutrillium ore), metals (ores, minerals, rock), biological (life).
- **Reading:** the band's summed signal at the plot, falling off with distance stretched along each source's direction, plus normal noise seeded per scan (spread 10 at Telemetry level 1, ×0.85 per level; Signature Profiles hook in AR-0140). Stored as `{n, x, y, band, reading, at}` (galaxy state v23 `scans`).
- **`place-scan` task:** Telemetry alone, 15–30 minutes by body size; needs the body found, reachable, with a board, a plot on it and a point left.
- **Budget:** each survey level started or reached on the body (detailed, ground) grants 2 per covered vein + 2, within 5–8: always enough for a scan and a Core Sample per vein (S4). Running and queued scans count.
- **View:** each known body's `scan` shows the grid, the regions once mapped (level 2), budget, points left and readings; never the sources.
- The puzzle is optional: estimates and the rest of the survey don't change with it. A body's board is only built once a survey grants points or scans exist: building one reads the body's deposits, which need the starting regions (slow); CI timed out the view tests until this.
- Design calls: the grid stand-in and its size; covering the three largest region deposits; the hidden-source and life rules; Telemetry runs scans alone (joint tasks hold both departments' slots, so a Science-led scan would wait out every survey); budget per survey level; noise numbers (all Q105).

Walk (local API, `fresh-start`): a detailed survey of PMG-5228 k granted 8 points and mapped its 8 regions on the grid; four volatiles scans along row 4 read 0, 28.5, 40.7 and 19.2, leaving 4; a plot off the board was refused. The Postman folder Galaxy / Surveying (18 requests) passed, including a scan refused before any survey and a reading on the board.
