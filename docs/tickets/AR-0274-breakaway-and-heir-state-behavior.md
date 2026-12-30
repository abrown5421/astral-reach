# AR-0274 — Breakaway, Successor and Heir State behavior

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E27 Enclaves and uplift |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0268](AR-0268-enclave-runtime-state.md), [AR-0128](done/AR-0128-breakaways-and-successor-states.md), [AR-0129](done/AR-0129-retire-command.md) |
| Canon | [0082](../lore/decisions/0082-collapse-and-retirement.md) |
| Branch | `feat-ar-0274-breakaway-and-heir-state-behavior` |
| PR | |

## Context

Civilizations created by collapse or retirement behave as NPC civilizations.

## Requirements

1. Breakaways start Hostile and can be reintegrated; Successor and Heir States follow their faction character.
2. Numbers are provisional entries in the tuning module tagged **Q108** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] They act as NPC civilizations.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
