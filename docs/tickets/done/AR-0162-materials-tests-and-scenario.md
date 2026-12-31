# AR-0162 — Materials tests and scenario

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E15 Mining, refining and materials |
| Status | Done |
| Size | M |
| Depends on | [AR-0155](AR-0155-extraction.md), [AR-0156](AR-0156-regrowth.md), [AR-0157](AR-0157-refining-landscape.md), [AR-0158](AR-0158-test-batches.md), [AR-0159](AR-0159-processes-and-production.md), [AR-0160](AR-0160-recipes-and-fabrication.md) |
| Canon | [0060](../../lore/decisions/0060-refining.md), [0073](../../lore/decisions/0073-regrowth.md), [0061](../../lore/decisions/0061-no-unwinnable-states.md) |
| Branch | `test-ar-0162-materials-tests-and-scenario` |
| PR | [#219](https://github.com/abrown5421/astral-reach/pull/219) |

## Context

Refining and regrowth need determinism and solvability tests.

## Requirements

1. Landscape seed regression.
2. The Standard Protocol always yields NT-9 from any ore.
3. Regrowth floors and catch-up.
4. A `refinery-lab` scenario: ore in stock and a refinery ready.

## Acceptance criteria

- [x] All listed tests pass.
- [x] The scenario loads in the library check.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load `refinery-lab`.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: `packages/sim/src/refining/guarantees.test.ts` and `scenarios/refinery-lab.json`.

- **Landscape seed regression:** the `astral-reach` landscape's peaks, first peak and hash are pinned (as in the v1 fixture).
- **The Standard Protocol always yields NT-9:** a run on 12 kg of each grade (residual, poor, standard, rich) makes the protocol's NT-9; a system's residual floor (200 kg) through it covers at least one short jump in at most 5 runs.
- **Catch-up:** a standing order on 200 kg of ore runs all 5 batches over a week offline, the same in one catch-up as day by day.
- **Regrowth floors and catch-up:** a stripped guaranteed deposit in an arrival system rises steadily past its floor within a day and back to full in weeks; a half-stripped face reads the same after three weeks whether the galaxy was advanced in one step or daily.
- **`refinery-lab`:** Commander a with 400 kg standard, 60 kg rich and 120 kg residual Nutrillium ore, raw materials for the repair recipes (iron ore, bauxite, copper ore, silica sand, regolith, water ice), vent-all, and one 4/4/4 test batch for NT-9 already on the board. It loads in the library check and through the API.
