# AR-0177 — Hacking puzzle engine

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E17 The opening arc |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0004](done/AR-0004-tuning-module.md) |
| Canon | [0059](../lore/decisions/0059-combat.md), [0088](../lore/decisions/0088-repair-pool.md), [0067](../lore/decisions/0067-hands-on-play.md), [0103](../lore/decisions/0103-defaults-from-ticket-writing.md) |
| Branch | `feat-ar-0177-hacking-puzzle-engine` |
| PR | |

## Context

Hacking is the optional puzzle used on the Drive Control Core, derelicts, ruins and A.R.I. sites.

## Requirements

1. A seeded network of system nodes per instance; the player probes nodes to learn their type (firewall, relay, trap, target) and submits an access path as a command.
2. The server checks the path; no time limit; probes cost a little time.
3. Department level sharpens probe readouts; a Static boost gives a small edge.
4. A department-task route around every use (never required).
5. Numbers are provisional entries in the tuning module tagged **Q114** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Instances are deterministic per seed.
- [ ] Valid paths succeed; invalid ones explain why.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

The puzzle's form (probe nodes, submit a path) is a default recorded in 0103.
