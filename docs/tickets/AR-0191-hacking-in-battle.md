# AR-0191 — Hacking in battle

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E18 Combat |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0187](AR-0187-battle-engine.md), [AR-0177](AR-0177-hacking-puzzle-engine.md) |
| Canon | [0059](../lore/decisions/0059-combat.md) |
| Branch | `feat-ar-0191-hacking-in-battle` |
| PR | |

## Context

Hacking is an optional PVE puzzle that turns into a battlefield event in the player's favor.

## Requirements

1. Hack attempts against derelicts, ruins and A.R.I. sites (never PVP) using the hacking engine.
2. Success creates an event: a subsystem goes down, bulkheads open, drones lose cohesion.
3. A department-task route around every hack.
4. Numbers are provisional entries in the tuning module tagged **Q90** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Hacks apply their event.
- [ ] PVP targets refuse hacking.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
