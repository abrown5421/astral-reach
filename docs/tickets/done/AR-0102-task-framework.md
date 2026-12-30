# AR-0102 — Task framework

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E10 Departments |
| Status | Done |
| Size | L |
| Depends on | [AR-0101](AR-0101-departments-and-starting-part.md), [AR-0010](AR-0010-timer-engine.md) |
| Canon | [0055](../../lore/decisions/0055-department-mechanics.md) (46a, 46g), [0067](../../lore/decisions/0067-hands-on-play.md), [departments](../../lore/mechanics/departments.md) |
| Branch | `feat-ar-0102-task-framework` |
| PR | [#156](https://github.com/abrown5421/astral-reach/pull/156) |

## Context

Every hands-on action in the game is a department task: started by a command, run as a timer, returning readouts that shape the next move (0067).

## Requirements

1. A **task kind registry**: each kind declares its lead department, optional supporting department (joint task), base duration in game time, inputs (materials, NT, crew requirements), validity checks, and a completion handler that returns state changes and **readout events**.
2. A `StartTask` command: checks the department is unlocked, a slot is free in each department involved, inputs are available; takes the inputs; schedules the task timer with its computed duration (AR-0104). If no slot is free, the task goes to the queue (AR-0103).
3. Completion runs the handler at the timer's end time, frees the slots, and starts queued tasks.
4. Tasks carry a seeded stream for any randomness in their outcome.
5. A stand-in task kind for tests; real kinds arrive with their epics.
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Tasks start, run and complete through commands and timers.
- [x] Joint tasks hold a slot in both departments.
- [x] Invalid starts are rejected without side effects.
- [x] Readouts appear as events.

## Test plan

**Automated:**
- Sim tests with stand-in task kinds, including joint tasks.

**Manual:**
- None; covered by tests.

## Out of scope

- Specific tasks (their epics).

## Notes

Readouts are what make tasks hands-on (design rule 12): every task kind should return something that informs the next choice.

Built with: `departments/tasks.ts`: task kinds (lead, optional support for a joint task, typed params, base game-time duration, inputs, own checks, a completion handler returning readouts), input kinds (available/take/give, so materials and NT plug in later), `defineTaskSystem`, `startTask`, the `start-task` command and the `department-task` timer kind. A start checks the kind, that every department involved is unlocked, the params, the kind's checks, a free slot in each department, and the inputs; then takes the inputs, fixes the duration breakdown (base × crew × head × level × morale, all 1 until AR-0104) and schedules the timer. Completion runs at the end time with the task's own stream (galaxy seed + task ID), frees the slots and emits `task-completed` with the readouts; an `after` hook is where AR-0103 starts queued tasks. Galaxy document v8 stores each Commander's running and queued tasks. Slots per level are tuned (Q118: 1, 1, 2, 2, 3). The departments view part shows each department's slots, running tasks (role, partner, timing, breakdown) and the kinds it can start. Dev drill task kinds (one per department plus a joint Science/Tactical sweep) stand in for real kinds in local and test only. Version-pinned tests now read `GALAXY_DOCUMENT.currentVersion`. Walk: new Postman folder Galaxy → Departments against the local API, ALL PASSED (start a drill, the three refusals, skip an hour, the drill completed with its readouts in the report).
