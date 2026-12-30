# AR-0102 — Task framework

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E10 Departments |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0101](done/AR-0101-departments-and-starting-part.md), [AR-0010](done/AR-0010-timer-engine.md) |
| Canon | [0055](../lore/decisions/0055-department-mechanics.md) (46a, 46g), [0067](../lore/decisions/0067-hands-on-play.md), [departments](../lore/mechanics/departments.md) |
| Branch | `feat-ar-0102-task-framework` |
| PR | |

## Context

Every hands-on action in the game is a department task: started by a command, run as a timer, returning readouts that shape the next move (0067).

## Requirements

1. A **task kind registry**: each kind declares its lead department, optional supporting department (joint task), base duration in game time, inputs (materials, NT, crew requirements), validity checks, and a completion handler that returns state changes and **readout events**.
2. A `StartTask` command: checks the department is unlocked, a slot is free in each department involved, inputs are available; takes the inputs; schedules the task timer with its computed duration (AR-0104). If no slot is free, the task goes to the queue (AR-0103).
3. Completion runs the handler at the timer's end time, frees the slots, and starts queued tasks.
4. Tasks carry a seeded stream for any randomness in their outcome.
5. A stand-in task kind for tests; real kinds arrive with their epics.
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Tasks start, run and complete through commands and timers.
- [ ] Joint tasks hold a slot in both departments.
- [ ] Invalid starts are rejected without side effects.
- [ ] Readouts appear as events.

## Test plan

**Automated:**
- Sim tests with stand-in task kinds, including joint tasks.

**Manual:**
- None; covered by tests.

## Out of scope

- Specific tasks (their epics).

## Notes

Readouts are what make tasks hands-on (design rule 12): every task kind should return something that informs the next choice.
