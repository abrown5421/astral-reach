# AR-0272 — Spacefaring Enclave behavior

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E27 Enclaves and uplift |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0268](AR-0268-enclave-runtime-state.md), [AR-0189](AR-0189-engagements.md) |
| Canon | [0030](../lore/decisions/0030-living-npc-factions.md), [0072](../lore/decisions/0072-plunder-and-raids.md), [0032](../lore/decisions/0032-life-layers-and-enclaves.md) |
| Branch | `feat-ar-0272-spacefaring-enclave-behavior` |
| PR | |

## Context

Local Spacefarers and Interstellar Powers travel, trade and sometimes attack.

## Requirements

1. Travel and territory for spacefaring Enclaves; wealth-driven attacks (0072 74g) under the same combat rules.
2. Numbers are provisional entries in the tuning module tagged **Q102** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Behavior follows rules shared with Commanders.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
