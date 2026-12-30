# AR-0105 — Crew and transfers

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E10 Departments |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0101](done/AR-0101-departments-and-starting-part.md) |
| Canon | [0055](../lore/decisions/0055-department-mechanics.md) (46d), [0097](../lore/decisions/0097-department-details.md) (D1) |
| Branch | `feat-ar-0105-crew-and-transfers` |
| PR | |

## Context

The Commander moves crew between departments; transfers take time. More crew means faster tasks; losses slow a department but never stop it.

## Requirements

1. A `TransferCrew` command: from one department to another, with a transfer time (tuning); crew in transfer count for neither.
2. A function other systems call to remove crew (death, injury) and to return them (recovery).
3. A hook to add trained crew from woken passengers (filled by E20).
4. View shows crew per department and transfers in progress.
5. Numbers are provisional entries in the tuning module tagged **Q118** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Transfers move crew after their time.
- [ ] Losses and recoveries change counts correctly.
- [ ] A department never needs crew to keep its minimum slot running (AR-0104).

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
