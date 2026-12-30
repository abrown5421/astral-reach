# AR-0403 — System Network's Development path at level 3

| Field | Value |
|-------|-------|
| Type | fix |
| Epic | E11 Milestones |
| Status | Done |
| Size | S |
| Depends on | [AR-0110](AR-0110-milestone-definitions.md), [AR-0117](AR-0117-milestone-tests-and-scenario.md) |
| Canon | [0098](../../lore/decisions/0098-milestone-numbers-and-the-translocator.md), [0066](../../lore/decisions/0066-milestones.md), [0061](../../lore/decisions/0061-no-unwinnable-states.md), [0026](../../lore/decisions/0026-ari-alignment-and-player-freedom.md) |
| Branch | `fix-ar-0403-system-network-development-level` |
| PR | [#173](https://github.com/abrown5421/astral-reach/pull/173) |

## Context

0098 gives System Network (milestone 11) a Development path of "90 structures; 3 departments at level 4". Department level 4 unlocks at milestone 11 itself, so the path can't be met before it. Every Commander has to take Expansion + Influence there, and the Milestones panel's "any 2 will do" is untrue at 11. AR-0117's solvability test pins this as the one exception. The developer decided to lower the department level to 3.

## Requirements

1. A new decision record amends 0098's milestone 11 row: the Development path needs departments at level 3, not 4. The count rises from 3 to 10, between milestone 10's "8 at level 3" and milestone 12's "5 at level 4".
2. The settled tuning values for milestone 11 follow the new record.
3. The solvability test's exception list becomes empty: every Development path's department level is unlocked before it's needed.

## Acceptance criteria

- [x] At milestone 11, any 2 of the 3 paths are enough, Development included.
- [x] No milestone's Development path needs a department level that unlocks at or after that milestone.

## Test plan

**Automated:**
- The solvability test, with no exceptions.
- The ladder and progress tests stay green.

**Manual:**
- None (a tuning change; the panel shows the new criterion from the same data).

## Out of scope

- Other milestone amounts; changing them after playtesting takes its own decision (0098).

## Notes

Raised in the E11 report; the developer chose level 3 on 2026-12-30.

Built with: Decision [0125](../../lore/decisions/0125-system-network-development-level.md) amends 0098's milestone 11 row: the Development path is 90 structures and **10 departments at level 3**, instead of 3 at level 4. Level 4 unlocks at milestone 11 itself, so the old path could never be met. The count rises to 10, so the path keeps climbing: 8 at level 3 (milestone 10), 10 at level 3 (11), 5 at level 4 (12). The decisions index marks 0098 "amended by 0125".

- `tuning.ts`: milestone 11's settled path values (departments 10, level 3), with a comment and a note in the entry's description.
- `solvability.test.ts`: the exception list is empty. No milestone's Development path needs a department level that unlocks at that milestone or later.
- `ladder.test.ts`: row 11 follows 0125.

Walk: the built sim gives milestone 11's Development path as `structuresWeighted>=90, departmentsAtLevel(3)>=10`, between milestone 10 (`8 at 3`) and 12 (`5 at 4`).
