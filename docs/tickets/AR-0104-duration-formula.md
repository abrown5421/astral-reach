# AR-0104 — Duration formula

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E10 Departments |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0102](done/AR-0102-task-framework.md) |
| Canon | [0055](../lore/decisions/0055-department-mechanics.md) (46f), [0062](../lore/decisions/0062-no-win-audit-floors.md), [departments](../lore/mechanics/departments.md) |
| Branch | `feat-ar-0104-duration-formula` |
| PR | |

## Context

Duration = base time × crew × head traits × department level × crew morale, each factor bounded so nothing becomes near-instant or endless, and every factor visible to the player.

## Requirements

1. Compute duration from the base and each factor with tuned lower and upper bounds.
2. Crew factor from crew assigned to the department; head factor from the head's traits (or 1 for a Deputy); level factor; morale factor from the Crew faction's favor (neutral until E12 supplies it).
3. **Zero-crew floor:** with no crew, the head (or a stand-in) still runs one slot at minimum speed (0062).
4. The view includes each task's factor breakdown so the UI can show it.
5. Duration is fixed when a task starts (later changes in crew don't alter running tasks).
6. Numbers are provisional entries in the tuning module tagged **Q118** (AR-0004).
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Each factor stays within bounds.
- [ ] Zero crew still runs at minimum speed.
- [ ] The breakdown matches the computed duration.

## Test plan

**Automated:**
- Sim tests across factor extremes.

**Manual:**
- None; covered by tests.

## Out of scope

- Morale's source (E12).

## Notes

Fixing duration at start keeps outcomes computable from inputs and end time (0002).
