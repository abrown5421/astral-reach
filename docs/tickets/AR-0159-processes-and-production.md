# AR-0159 — Processes and production

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E15 Mining, refining and materials |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0158](done/AR-0158-test-batches.md), [AR-0137](done/AR-0137-artifact-framework.md) |
| Canon | [0060](../lore/decisions/0060-refining.md), [0067](../lore/decisions/0067-hands-on-play.md) |
| Branch | `feat-ar-0159-processes-and-production` |
| PR | |

## Context

A good set of settings becomes a Process: a tradeable artifact the player just runs.

## Requirements

1. Save settings as a **Process** artifact, named with its variant (AR-0137).
2. The vessel starts with the **A.R.I. Standard Protocols**: decent for NT-7 and NT-8, about 3× wasteful for NT-9.
3. A production task runs a Process on ore; standing orders can queue production.
4. Enclaves that know NT-9 can teach or trade Processes (hook for E27, E28).
5. Numbers are provisional entries in the tuning module tagged **Q91** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Processes run reliably.
- [ ] Standard Protocols match the canon ratios.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
