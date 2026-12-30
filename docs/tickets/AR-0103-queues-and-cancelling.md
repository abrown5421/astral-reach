# AR-0103 — Queues and cancelling

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E10 Departments |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0102](done/AR-0102-task-framework.md) |
| Canon | [0055](../lore/decisions/0055-department-mechanics.md) (46b), [0097](../lore/decisions/0097-department-details.md) (D2) |
| Branch | `feat-ar-0103-queues-and-cancelling` |
| PR | |

## Context

Each department queues about 3 tasks that start automatically, so the ship keeps working while the player is offline.

## Requirements

1. A queue per department (length from tuning); queued tasks start automatically when a slot frees, during timer resolution (so they chain correctly while offline).
2. Commands to reorder and remove queued tasks (free).
3. A command to cancel a running task: loses the time spent, **refunds its inputs in full** (D2), frees the slot, starts the next queued task.
4. Inputs for queued tasks are checked again when they start; if missing, the task is skipped with a readout, and the next one starts.
5. Numbers are provisional entries in the tuning module tagged **Q118** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Queued tasks chain correctly across a long offline gap.
- [ ] Reorder, remove and cancel work as specified.
- [ ] Missing inputs skip a task with a readout.

## Test plan

**Automated:**
- Sim tests, including the catch-up harness (AR-0011).

**Manual:**
- None; covered by tests.

## Out of scope

- Standing orders beyond queues (later epics).

## Notes

Taking inputs at start (not at queue time) keeps queues from locking up resources.
