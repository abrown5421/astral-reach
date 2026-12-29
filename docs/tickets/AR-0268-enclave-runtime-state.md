# AR-0268 — Enclave runtime state

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E27 Enclaves and uplift |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0087](done/AR-0087-seeded-history.md), [AR-0010](done/AR-0010-timer-engine.md) |
| Canon | [0030](../lore/decisions/0030-living-npc-factions.md), [0032](../lore/decisions/0032-life-layers-and-enclaves.md), [0095](../lore/decisions/0095-life-generation.md) |
| Branch | `feat-ar-0268-enclave-runtime-state` |
| PR | |

## Context

Enclaves live on after generation: their era curves continue and Commanders change them.

## Requirements

1. Enclave state as generated base plus stored changes; closed-form era progression; territory growth; stockpiles for spacefaring Enclaves; NT knowledge by type.
2. Numbers are provisional entries in the tuning module tagged **Q116** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] State evolves deterministically.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
