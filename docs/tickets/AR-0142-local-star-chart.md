# AR-0142 — Local star chart

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0132](done/AR-0132-knowledge-model.md), [AR-0113](done/AR-0113-unlock-registry.md) |
| Canon | [0100](../lore/decisions/0100-surveying-details.md) (S8), [0066](../lore/decisions/0066-milestones.md), [0045](../lore/decisions/0045-ship-to-civilization.md) |
| Branch | `feat-ar-0142-local-star-chart` |
| PR | |

## Context

From milestone 2 the Vessel stage has a local star chart, so the jump stages have a map.

## Requirements

1. From milestone 2 (unlock registry), list stars within the current jump range with type and distance.
2. Large planets of a system become known on arrival or from a traded chart.
3. A view part for the chart.
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] The chart appears at milestone 2.
- [ ] It lists only stars in range.
- [ ] No planets appear for unvisited, uncharted systems.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Jump range (E14).

## Notes

Jump range reads from a provider until E14.
