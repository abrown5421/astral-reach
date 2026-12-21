# 0007 — One galaxy per seed, 25 Commanders maximum

Status: Accepted, amended by [0009](0009-galaxy-lifecycle-and-encounters.md) (players no longer choose seeds; galaxies use enrollment windows)
Date: 2026-12-09
Area: Design + Technical

## Context
Open questions Q13 (launch shape) and Q15 (galaxy population). The game is PVE-first, but several Commanders should be able to share a galaxy ([0005](0005-shared-galaxy-pve.md)).

## Decision
- **A galaxy is identified by its seed.** There is exactly one live galaxy per seed; there are never two copies of the same seed.
- **A galaxy holds at most 25 Commanders.** This counts Commanders who have a place in the galaxy, not how many are online at the same moment. (Since play is asynchronous, the number online at once is not a technical limit.)
- **A full galaxy can't be joined.** The player has to choose or be given a different seed. Seeds are effectively unlimited, so nobody is shut out of the game, only out of a specific galaxy.
- **Launch with shared galaxies from day one.** The focus is PVE; sharing is simply allowed. No separate solo mode.

## Alternatives considered
- **Solo galaxies first, shared later:** delays testing the shared-galaxy rules and needs a migration later.
- **Multiple copies of a popular seed:** adds complexity (copy IDs, which copy to join) for little benefit.
- **No cap:** unbounded load and conflicts in a single galaxy, and encounters stop being rare.

## Consequences
- All interactions between Commanders happen **inside one galaxy of at most 25**, so conflicts and the work of resolving them stay small. Data is naturally partitioned by galaxy.
- Galaxy size and starting spacing must be tuned so that 25 Commanders rarely meet early but can meet as they expand (still open as Q15).
- Places held by players who quit can fill a galaxy permanently. A rule for freeing places is needed (Q17).
- How a new player gets a galaxy is still open (Q23). If every new player gets a brand-new random seed, two players would almost never share a galaxy unless they share seeds on purpose.
