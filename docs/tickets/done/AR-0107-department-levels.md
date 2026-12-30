# AR-0107 — Department levels

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E10 Departments |
| Status | Done |
| Size | M |
| Depends on | [AR-0102](AR-0102-task-framework.md) |
| Canon | [0055](../../lore/decisions/0055-department-mechanics.md) (46e), [0069](../../lore/decisions/0069-structures-and-colony-building.md) (72f), [0066](../../lore/decisions/0066-milestones.md) |
| Branch | `feat-ar-0107-department-levels` |
| PR | [#161](https://github.com/abrown5421/astral-reach/pull/161) |

## Context

Departments grow from level 1 to 5. Each level needs a milestone plus materials for its structure, and adds slots, speed and quality.

## Requirements

1. A `RaiseDepartmentLevel` command (itself a task for the department, or Engineering, as the structure is built).
2. **Requirement hooks**: a milestone check (E11 provides the milestone and level caps; until then, a placeholder that allows level 2 in tests) and a structure or materials check (E15, E21 provide recipes; a department's level structure is its building, 0069 72f).
3. Effects per level: task slots, speed factor and quality (for example Science's level sets survey capability, 0054).
4. Numbers are provisional entries in the tuning module tagged **Q118** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Levels rise only when requirements pass.
- [x] Effects apply immediately after.
- [x] Levels never exceed 5 or the milestone cap.

## Test plan

**Automated:**
- Sim tests with stand-in requirement hooks.

**Manual:**
- None; covered by tests.

## Out of scope

- Real recipes and milestone caps (E11, E15, E21).

## Notes

Keep the hooks small interfaces so later epics plug in without changing this ticket's code.

Built with: `departments/levels.ts`: raising a level is the `raise-department-level` task, led by Engineering (it builds the department's level structure, 0069 72f), for a tuned base time per level (Q118: 10, 30, 90 and 180 game days, about 40 minutes to 12 hours) times the duration factors. A `raise-department-level` {department} command starts or queues it for the next level. Two small hooks decide what a raise needs: `milestoneCap` (E11; until then production allows no raise and dev tools and tests a placeholder cap of level 2) and `structure`, the materials taken as the task's inputs (E15, E21; free until recipes exist; refunded on cancel). Refusals: past the cap ("needs a milestone"), past level 5, a skipped level, a raise already under way, a locked department. The level applies when the raise completes: task slots, the level factor and a new quality multiplier (Q118: ×1 to ×1.4 by level, times the head's trait; `departmentQuality` and `departmentRisk` for later task kinds), and a newly opened slot starts the next queued task at once. Event: `department-level-raised`. The view shows each department's level cap, quality and next level (its time, inputs and what blocks it). Walk: the Postman Departments folder raises Science to level 2 through Engineering, skips an hour to see it at level 2 with higher quality, and is refused level 3 (403): ALL PASSED.
