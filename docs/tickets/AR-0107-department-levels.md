# AR-0107 — Department levels

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E10 Departments |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0102](done/AR-0102-task-framework.md) |
| Canon | [0055](../lore/decisions/0055-department-mechanics.md) (46e), [0069](../lore/decisions/0069-structures-and-colony-building.md) (72f), [0066](../lore/decisions/0066-milestones.md) |
| Branch | `feat-ar-0107-department-levels` |
| PR | |

## Context

Departments grow from level 1 to 5. Each level needs a milestone plus materials for its structure, and adds slots, speed and quality.

## Requirements

1. A `RaiseDepartmentLevel` command (itself a task for the department, or Engineering, as the structure is built).
2. **Requirement hooks**: a milestone check (E11 provides the milestone and level caps; until then, a placeholder that allows level 2 in tests) and a structure or materials check (E15, E21 provide recipes; a department's level structure is its building, 0069 72f).
3. Effects per level: task slots, speed factor and quality (for example Science's level sets survey capability, 0054).
4. Numbers are provisional entries in the tuning module tagged **Q118** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Levels rise only when requirements pass.
- [ ] Effects apply immediately after.
- [ ] Levels never exceed 5 or the milestone cap.

## Test plan

**Automated:**
- Sim tests with stand-in requirement hooks.

**Manual:**
- None; covered by tests.

## Out of scope

- Real recipes and milestone caps (E11, E15, E21).

## Notes

Keep the hooks small interfaces so later epics plug in without changing this ticket's code.
