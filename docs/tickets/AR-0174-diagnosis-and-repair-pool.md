# AR-0174 — Diagnosis and the repair pool

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E17 The opening arc |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0173](AR-0173-awakening-and-the-call.md), [AR-0102](done/AR-0102-task-framework.md) |
| Canon | [0056](../lore/decisions/0056-jump-drive-repair.md), [0088](../lore/decisions/0088-repair-pool.md), [0101](../lore/decisions/0101-finishing-the-tickets-and-defaults.md) |
| Branch | `feat-ar-0174-diagnosis-and-repair-pool` |
| PR | |

## Context

Four of seven drive parts are damaged at every start, with equal total effort.

## Requirements

1. The pool of 7 parts; containment chamber and navigation calibration always damaged; the seed picks 2 of the other 5, with severities that balance total effort.
2. A Diagnosis task (Engineering) reveals the damaged parts and severities.
3. Repair dependencies: frame before power coupling; navigation calibration before the Drive Control Core is verified.
4. Numbers are provisional entries in the tuning module tagged **Q114** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Every start has 4 parts with equal total effort.
- [ ] Diagnosis reveals them.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
