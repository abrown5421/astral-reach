# AR-0104 — Duration formula

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E10 Departments |
| Status | Done |
| Size | M |
| Depends on | [AR-0102](AR-0102-task-framework.md) |
| Canon | [0055](../../lore/decisions/0055-department-mechanics.md) (46f), [0062](../../lore/decisions/0062-no-win-audit-floors.md), [departments](../../lore/mechanics/departments.md) |
| Branch | `feat-ar-0104-duration-formula` |
| PR | [#158](https://github.com/abrown5421/astral-reach/pull/158) |

## Context

Duration = base time × crew × head traits × department level × crew morale, each factor bounded so nothing becomes near-instant or endless, and every factor visible to the player.

## Requirements

1. Compute duration from the base and each factor with tuned lower and upper bounds.
2. Crew factor from crew assigned to the department; head factor from the head's traits (or 1 for a Deputy); level factor; morale factor from the Crew faction's favor (neutral until E12 supplies it).
3. **Zero-crew floor:** with no crew, the head (or a stand-in) still runs one slot at minimum speed (0062).
4. The view includes each task's factor breakdown so the UI can show it.
5. Duration is fixed when a task starts (later changes in crew don't alter running tasks).
6. Numbers are provisional entries in the tuning module tagged **Q118** (AR-0004).
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Each factor stays within bounds.
- [x] Zero crew still runs at minimum speed.
- [x] The breakdown matches the computed duration.

## Test plan

**Automated:**
- Sim tests across factor extremes.

**Manual:**
- None; covered by tests.

## Out of scope

- Morale's source (E12).

## Notes

Fixing duration at start keeps outcomes computable from inputs and end time (0002).

Built with: `departments/duration.ts`: duration = base × crew × head × level × morale (0055 46f), each factor bounded (Q118) and kept in the task's breakdown, fixed at start. Crew factor = (crew reference 10 ÷ crew) ^ 0.5 within [0.6, 2]: more crew is faster (twice the crew is about 30% faster). Zero crew takes the slowest bound and the department keeps one slot (0062 92a: `taskSlots` returns 1 with no crew, whatever the level). Level factors 1, 0.9, 0.8, 0.7, 0.6. Head factor within [0.8, 1.25], 1 for a Deputy, neutral until traits arrive (AR-0106); morale within [0.8, 1.25], neutral until favor with the crew (E12). The combined range stays between about 0.23× and 3.1× the base. The test kit now gives every starting department the crew reference (10, still 90 in all) so earlier tests keep exact durations; `seededCrew` keeps the seeded split. Walk: the Postman Departments folder (now checking that the breakdown multiplies out) ALL PASSED; drills in the seeded fresh-start ran 16.7 real minutes in Engineering (14 crew, factor 0.845) and 23.6 in Telemetry and Communications (7 crew, 1.195).
