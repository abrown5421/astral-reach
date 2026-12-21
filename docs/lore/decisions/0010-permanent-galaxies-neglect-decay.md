# 0010 — Permanent galaxies and neglect decay

Status: Accepted, completed by [0096](0096-lifecycle-details.md)
Date: 2026-12-10
Area: Design
Amends: [0009](0009-galaxy-lifecycle-and-encounters.md) §6 (inactive Commanders)

## Context
Open question Q16 (does a galaxy end?). 0009 made inactive civilizations go **dormant**: protected, frozen, timers paused. The developer instead wants regular play to keep a civilization's reach intact, and an absent or bored Commander's empire to shrink.

## Decision
- **Galaxies never end.** No seasons, no finale. The game continues for as long as Commanders keep building.
- **Neglect decay:** a civilization's reach has to be kept up. After a **grace period** without activity, holdings start being lost **from the outside in**: those with the lowest hold strength go first ([0011](0011-home-world-and-hold-strength.md)).
- **The home world is never lost to neglect.** A returning Commander always has at least their home world, and resumes from whatever remains.
- **Lost holdings become derelicts** that other Commanders can find and explore.
- **No frozen dormancy.** Absent civilizations keep running: their timers continue, their departments follow standing orders, and the normal war rules apply to them. This replaces 0009 §6.

## Alternatives considered
- **Dormancy (0009 §6):** protects absent players, but a galaxy fills with frozen empires and nothing changes.
- **No decay:** abandoned empires hold territory forever and block expansion in a galaxy that never ends.

## Consequences
- Decay is computed lazily from the time of last activity, like any other timer. No background jobs.
- **Login-pressure risk:** decay must not turn the game into a daily chore. The grace period and decay rate are tuned so a short break costs a little frontier, never core progress.
- Dormancy's exception to "one clock for everyone" is gone.
- Decay is a steady source of derelict content.
- What counts as "activity" (logging in, or issuing commands) is TBD.
