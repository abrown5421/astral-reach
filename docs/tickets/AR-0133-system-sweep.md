# AR-0133 — System Sweep

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0132](done/AR-0132-knowledge-model.md), [AR-0102](done/AR-0102-task-framework.md) |
| Canon | [0100](../lore/decisions/0100-surveying-details.md) (S2), [0054](../lore/decisions/0054-exploring-a-system.md) (8a) |
| Branch | `feat-ar-0133-system-sweep` |
| PR | |

## Context

Moons, belts and small bodies aren't known on arrival; they're found by scanning.

## Requirements

1. A **System Sweep** task kind (Telemetry, about 1 hour) usable anywhere in the system.
2. Completion reveals all moons and belts; each undiscovered small body is found with odds that rise with Telemetry's level.
3. Detection uses a seeded order per Commander and system, so repeat sweeps find more and results are deterministic.
4. A readout: what was found, and a hint whether more small bodies may remain.
5. Numbers are provisional entries in the tuning module tagged **Q105** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] A sweep reveals all moons and belts.
- [ ] Repeat sweeps find more small bodies until none remain.
- [ ] Results are identical for the same seed.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Surveying the bodies found (AR-0134).

## Notes

Telemetry level effects come from the department level (AR-0107).
