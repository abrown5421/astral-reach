# AR-0287 — Contract generation

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E29 Missions and contracts |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0286](AR-0286-missions-board-model.md), [AR-0268](AR-0268-enclave-runtime-state.md) |
| Canon | [0071](../lore/decisions/0071-missions-and-contracts.md) |
| Branch | `feat-ar-0287-contract-generation` |
| PR | |

## Context

Contracts come mostly from factions' real needs, plus a pool.

## Requirements

1. About 70% needs, 30% pool; contract types; active cap; private offers.
2. Numbers are provisional entries in the tuning module tagged **Q101** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Generation is deterministic.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
