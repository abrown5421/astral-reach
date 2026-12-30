# AR-0227 — Logistics networks and stock rules

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E22 Logistics |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0226](AR-0226-supply-routes.md), [AR-0113](done/AR-0113-unlock-registry.md) |
| Canon | [0068](../lore/decisions/0068-logistics.md), [0070](../lore/decisions/0070-colony-simulation.md) |
| Branch | `feat-ar-0227-networks-and-stock-rules` |
| PR | |

## Context

From milestone 14, hubs and stock rules balance holdings automatically.

## Requirements

1. Hubs; stock rules ("keep this holding at 200 t of food or more"); automatic balancing; supply sharing between colonies (0070 100g).
2. Numbers are provisional entries in the tuning module tagged **Q97** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Stock rules hold targets when supply allows.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
