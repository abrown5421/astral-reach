# AR-0298 — NPC attacks

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E30 Plunder and raids |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0272](AR-0272-spacefaring-enclave-behavior.md), [AR-0294](AR-0294-raids.md) |
| Canon | [0072](../lore/decisions/0072-plunder-and-raids.md) |
| Branch | `feat-ar-0298-npc-attacks` |
| PR | |

## Context

Wealth draws NPC attacks; who attacks unprovoked follows character.

## Requirements

1. Odds from visible wealth and archetype; same combat rules.
2. Numbers are provisional entries in the tuning module tagged **Q102** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Odds follow inputs.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
