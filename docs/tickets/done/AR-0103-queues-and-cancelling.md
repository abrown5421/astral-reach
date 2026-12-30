# AR-0103 — Queues and cancelling

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E10 Departments |
| Status | Done |
| Size | M |
| Depends on | [AR-0102](AR-0102-task-framework.md) |
| Canon | [0055](../../lore/decisions/0055-department-mechanics.md) (46b), [0097](../../lore/decisions/0097-department-details.md) (D2) |
| Branch | `feat-ar-0103-queues-and-cancelling` |
| PR | [#157](https://github.com/abrown5421/astral-reach/pull/157) |

## Context

Each department queues about 3 tasks that start automatically, so the ship keeps working while the player is offline.

## Requirements

1. A queue per department (length from tuning); queued tasks start automatically when a slot frees, during timer resolution (so they chain correctly while offline).
2. Commands to reorder and remove queued tasks (free).
3. A command to cancel a running task: loses the time spent, **refunds its inputs in full** (D2), frees the slot, starts the next queued task.
4. Inputs for queued tasks are checked again when they start; if missing, the task is skipped with a readout, and the next one starts.
5. Numbers are provisional entries in the tuning module tagged **Q118** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Queued tasks chain correctly across a long offline gap.
- [x] Reorder, remove and cancel work as specified.
- [x] Missing inputs skip a task with a readout.

## Test plan

**Automated:**
- Sim tests, including the catch-up harness (AR-0011).

**Manual:**
- None; covered by tests.

## Out of scope

- Standing orders beyond queues (later epics).

## Notes

Taking inputs at start (not at queue time) keeps queues from locking up resources.

Built with: Queues live per lead department (3 places, Q118). `start-task` now starts or queues: a task queues when a slot it needs is taken or when tasks already wait in its lead department (so the queue keeps its order), checked at queue time but taking nothing. Queued tasks start in `startQueuedTasks`, run after every completion and cancel during timer resolution, department by department, each queue in order: a queue waits while its first task lacks a slot; a first task that can't start for another reason (missing inputs, a failed check) is skipped with a `task-skipped` readout and the next one tries. `cancel-task` cancels a running task's timer, refunds its inputs in full through the input kinds (0097 D2) and starts the next queued task; `remove-queued-task` and `reorder-queue` (the whole queue, each task once) are free. Events: `task-queued` (with its place), `task-skipped`, `task-cancelled` (with what was refunded), `task-removed`, `queue-reordered`. The view shows each department's queue and its length. Tests cover the cap, chaining, order, skipping, reorder and remove, cancel (refund, both slots of a joint task, nothing to cancel) and the catch-up harness across 3 days away with full queues. Walk: the Postman Galaxy → Departments folder, rewritten for queues, ALL PASSED against the local API.
