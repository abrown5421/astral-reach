# AR-0270 — NPC wars and events

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E27 Enclaves and uplift |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0268](AR-0268-enclave-runtime-state.md) |
| Canon | [0030](../lore/decisions/0030-living-npc-factions.md), [0071](../lore/decisions/0071-missions-and-contracts.md) |
| Branch | `feat-ar-0270-npc-wars-and-events` |
| PR | |

## Context

Enclaves fight each other and suffer events that drive Contracts and Galactic Appeals.

## Requirements

1. Seeded NPC wars and events (plagues, shortages, Feral threats) as timers.
2. Events feed Contract needs and Appeals.
3. Numbers are provisional entries in the tuning module tagged **Q116** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Events are deterministic.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
