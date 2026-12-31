# AR-0139 — Core Samples and payoff

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Done |
| Size | M |
| Depends on | [AR-0138](AR-0138-scan-point-puzzle.md), [AR-0074](AR-0074-deposits.md) |
| Canon | [0078](../../lore/decisions/0078-puzzle-layers.md) (98a), [0100](../../lore/decisions/0100-surveying-details.md) (S4), [0073](../../lore/decisions/0073-regrowth.md) |
| Branch | `feat-ar-0139-core-samples-and-payoff` |
| PR | [#195](https://github.com/abrown5421/astral-reach/pull/195) |

## Context

The puzzle ends with a Core Sample: a guess checked on the ground.

## Requirements

1. A `TakeCoreSample` command spends one scan point at a plot.
2. On a vein's core: reveals the **exact amount** and marks the **best plot** (extractors there yield more, a hook for E15). On the vein but off the core: "vein edge". Elsewhere: "off vein".
3. Hidden seams and small rare deposits found this way are added to the Commander's knowledge.
4. A **solvability check** in the generator tests: a well-placed set of scans can always locate each covered deposit's core within the minimum budget.
5. Numbers are provisional entries in the tuning module tagged **Q105** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Core Samples report hit, edge or miss correctly.
- [x] A hit reveals the exact amount and best plot.
- [x] The solvability check passes across many seeds.

## Test plan

**Automated:**
- Sim tests, including the solvability check.

**Manual:**
- None; covered by tests.

## Out of scope

- Extractor yields (E15).

## Notes

Rule 11: puzzles never gate survival; the baseline is always enough to mine.

Built with: Core Samples (`packages/sim/src/survey/samples.ts`):

- **`core-sample` task:** Science alone, 30–60 minutes by body size; spends a scan point from the same budget as scans (running and queued ones count); needs what a scan needs.
- **Result:** the nearest deposit source by its own length and width: within 0.5 of the core, **core** (exact amount to the kilogram, best plot = the core plot); within 2, **vein edge**; else **off vein** (Q105).
- **Deposit sources:** the covered veins, plus hidden seams (fresh face on one of the body's metal deposits, 10–30% of it, 0073) and small rare deposits (an invented material, 20–200 kg). Anomalies and life don't count.
- **Knowledge:** samples are stored on the board (galaxy state v24, migration adds empty `samples`); deposits struck on their cores (hidden ones included) are derived from them: the scan view lists them (`struck`) and the samples, and a struck deposit's estimate becomes "exactly N kg".
- **E15 hook:** `bestPlotOf(state, commanderId, system, body, depositId)`.
- **Solvability:** every deposit source gets its own core plot, so a Core Sample on each core strikes it; the budget covers a scan and a sample per covered vein. Tested across 60 systems near a start.
- The board view moved to `scan-view.ts`.
- Design calls: the zones; Science runs samples alone with no landing needed (a drill probe); hidden seam and small rare deposit sizes; exact amounts to the kilogram.

Walk (local API, `fresh-start`): after a detailed survey of PMG-5228 k, five volatiles scans peaked at 86.1 at (9,6); Core Samples at (9,6) and (10,6) hit the vein edge, (8,6) the core of a water-ice vein, "exactly 12,597 kg", best plot (8,5); the deposit's estimate in the view read the same. Found while walking: generated amounts are fractional, so exact amounts are rounded to the kilogram. The Postman folder Galaxy / Surveying (21 requests) passed.
