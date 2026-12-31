# AR-0133 — System Sweep

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Done |
| Size | M |
| Depends on | [AR-0132](AR-0132-knowledge-model.md), [AR-0102](AR-0102-task-framework.md) |
| Canon | [0100](../../lore/decisions/0100-surveying-details.md) (S2), [0054](../../lore/decisions/0054-exploring-a-system.md) (8a) |
| Branch | `feat-ar-0133-system-sweep` |
| PR | [#189](https://github.com/abrown5421/astral-reach/pull/189) |

## Context

Moons, belts and small bodies aren't known on arrival; they're found by scanning.

## Requirements

1. A **System Sweep** task kind (Telemetry, about 1 hour) usable anywhere in the system.
2. Completion reveals all moons and belts; each undiscovered small body is found with odds that rise with Telemetry's level.
3. Detection uses a seeded order per Commander and system, so repeat sweeps find more and results are deterministic.
4. A readout: what was found, and a hint whether more small bodies may remain.
5. Numbers are provisional entries in the tuning module tagged **Q105** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] A sweep reveals all moons and belts.
- [x] Repeat sweeps find more small bodies until none remain.
- [x] Results are identical for the same seed.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Surveying the bodies found (AR-0134).

## Notes

Telemetry level effects come from the department level (AR-0107).

Built with: The System Sweep (`packages/sim/src/survey/sweep.ts`, task kind `system-sweep`):

- **A Telemetry task** of about an hour (tuning `surveying.sweepTime`, Q105), in the system the vessel is in. `systemId` is optional (the department panel's start button sends none); another system is refused.
- **Reveals every moon and belt.** Small bodies (planets too small to be seen on arrival, and comets) are each found with odds by Telemetry's level: 35% at level 1 to 75% at level 5 (`surveying.smallBodyOdds`, Q105).
- **Deterministic:** small bodies are tried in an order seeded per Commander and system, and each sweep rolls from its own stream (the sweep's number). A sweep that would find none finds the next one in that order, so repeat sweeps always find more until none remain.
- **Readout:** the system, every body found (designation and kind) and `moreMayRemain`.
- The knowledge record counts sweeps per system.

Walk (local API, `fresh-start`): the first sweep of PMG-5228 found 22 moons, a small planet and a comet, with nothing more to find; two more sweeps found nothing. The new Postman folder Galaxy / Surveying passed, and so did Departments.
