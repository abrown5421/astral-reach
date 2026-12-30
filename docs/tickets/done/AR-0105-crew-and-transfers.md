# AR-0105 — Crew and transfers

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E10 Departments |
| Status | Done |
| Size | M |
| Depends on | [AR-0101](AR-0101-departments-and-starting-part.md) |
| Canon | [0055](../../lore/decisions/0055-department-mechanics.md) (46d), [0097](../../lore/decisions/0097-department-details.md) (D1) |
| Branch | `feat-ar-0105-crew-and-transfers` |
| PR | [#159](https://github.com/abrown5421/astral-reach/pull/159) |

## Context

The Commander moves crew between departments; transfers take time. More crew means faster tasks; losses slow a department but never stop it.

## Requirements

1. A `TransferCrew` command: from one department to another, with a transfer time (tuning); crew in transfer count for neither.
2. A function other systems call to remove crew (death, injury) and to return them (recovery).
3. A hook to add trained crew from woken passengers (filled by E20).
4. View shows crew per department and transfers in progress.
5. Numbers are provisional entries in the tuning module tagged **Q118** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Transfers move crew after their time.
- [x] Losses and recoveries change counts correctly.
- [x] A department never needs crew to keep its minimum slot running (AR-0104).

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Passenger training (E20).
- Injuries and medicine (E16).

## Notes

Crew totals are shared with Admin's food and quarters later (E16).

Built with: `departments/crew.ts`: `transfer-crew` {from, to, count} takes the crew out of an unlocked department at once and schedules a `crew-transfer` timer for the tuned transfer time (Q118: 3 game days, about 12 real minutes); crew in transfer count for neither department, and nothing else is stored (the view reads the timers). Refusals: more crew than the department has, the same department twice, a locked department. A department can be emptied: it still runs one slot at minimum speed (AR-0104). Hooks for other systems: `removeCrew` (death, injury; never below zero, returns how many), `returnCrew` (recovery, arrivals) and `addTrainedCrew` (woken passengers, E20). Running tasks keep their duration. The view adds transfers in progress and the crew in transfer. Walk: the Postman Departments folder now transfers 3 crew from Admin to Science (87 in departments, 3 in transfer), gets the too-many refusal (403) and sees them arrived after the skip (90 again): ALL PASSED.
