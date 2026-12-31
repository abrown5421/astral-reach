# AR-0178 — Drive Control Core and the first jump

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E17 The opening arc |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0177](AR-0177-hacking-puzzle-engine.md), [AR-0175](AR-0175-core-repairs.md), [AR-0176](AR-0176-pool-repairs.md), [AR-0150](done/AR-0150-jumps.md) |
| Canon | [0088](../lore/decisions/0088-repair-pool.md), [0056](../lore/decisions/0056-jump-drive-repair.md), [0101](../lore/decisions/0101-finishing-the-tickets-and-defaults.md) |
| Branch | `feat-ar-0178-drive-control-core-and-first-jump` |
| PR | |

## Context

The last repair and the test jump that ends the arc.

## Requirements

1. Drive Control Core: the A.R.I. Standard Restore (a long Communications task) or the hacking puzzle (much faster); the derelict can supply a working copy (hook, E19).
2. Story beat: the firmware shows A.R.I.'s asset tracking and lockdown authority.
3. When all parts are fixed: a stage 1 drive (15 ly); the first jump is a short test jump that ends the arc with an event.
4. Numbers are provisional entries in the tuning module tagged **Q114** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] The core completes by either path.
- [ ] The arc ends on the first jump.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
