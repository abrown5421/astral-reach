# 0125 — System Network's Development path at level 3

Status: Accepted
Date: 2026-12-30
Area: Design
Amends: [0098](0098-milestone-numbers-and-the-translocator.md) M2 (milestone 11's Development path)
Related: [0066](0066-milestones.md), [0061](0061-no-unwinnable-states.md), [0026](0026-ari-alignment-and-player-freedom.md)

## Context
0098 gives System Network (milestone 11) a Development path of "90 structures; 3 departments at level 4". Department level 4 is one of milestone 11's own unlocks, so no department can be at level 4 before it. That path could never be met, and every Commander had to take Expansion + Influence at milestone 11. Nobody was stranded: two paths stayed open, as design rule 11 requires. But one path was required in practice (against design rule 10), and the Milestones panel's "any 2 will do" was untrue there. AR-0117's solvability test found this as the one such case on the ladder. The developer chose to lower the department level to 3.

## Decision
- **Milestone 11's Development path is 90 structures and 10 departments at level 3** (amends 0098 M2, row 11). Level 3 unlocks at milestone 7.
- **The count rises from 3 to 10.** "3 at level 3" would be easier than milestone 10's "8 at level 3". 10 keeps the path climbing: 8 at level 3 (milestone 10), 10 at level 3 (11), 5 at level 4 (12).
- **Every other value in 0098 M2 stands.**
- **A standing rule for later changes:** a milestone's Development path never needs a department level that unlocks at that milestone or later. The solvability test enforces it.

## Alternatives considered
- **Unlock level 4 at milestone 10:** moves the level-cap table, which the department rules and later milestones build on.
- **Keep the gap on purpose:** makes one path required at milestone 11, against design rule 10, and the panel would need to say so.
- **3 departments at level 3:** easier than milestone 10's Development path.

## Consequences
- AR-0403 changes the settled tuning values and empties the solvability test's exception list.
- At milestone 11, any two paths are enough again, Development included.
