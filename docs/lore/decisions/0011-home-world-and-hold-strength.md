# 0011 — Home world and hold strength

Status: Accepted, amended by [0014](0014-founding-the-home-world.md) (where and when the home world is founded) and [0029](0029-favor-system.md) (total loss of your own people's favor ends the game)
Date: 2026-12-10
Area: Design
Amends: [0009](0009-galaxy-lifecycle-and-encounters.md) §5 (loss limits)

## Context
Open question Q24 (what counts as core and what counts as frontier). 0009 protected the "home system and core colonies" as a yes-or-no rule. The developer wants a single protected capital, with protection that falls off gradually as distance from it grows.

## Decision
- **Choosing a home world is part of the mission.** The Commander picks a world to be their civilization's capital, where they "set up camp." Expansion grows outward from it: nearby planets and moons, then other systems, then sectors.
- **The home world can never be lost**, to war or to neglect.
- **Every other holding has a hold strength:** how hard it is to lose. It is highest close to the home world and falls with distance:

  | Holding | Hold strength |
  |---------|---------------|
  | Moons and planets in the home system | Highest |
  | Other systems in the home sector | Medium |
  | Holdings in other sectors | Lowest |

- **War and neglect both remove the weakest holdings first** ([0010](0010-permanent-galaxies-neglect-decay.md)).
- The **"core colony"** concept from 0009 is removed.

## Alternatives considered
- **Protected core colonies, yes or no (0009):** a hard edge (protected or not) creates odd boundary cases, and players would game the count.
- **No protection:** breaks the promise that losing never ends a player's game.

## Consequences
- Hold strength is a calculated value, not stored. Its formula is TBD. Distance from the home world is the main factor; development, defenses, and population may add to it.
- Players who expand far are taking on risk. Distant holdings are worth more but harder to keep.
- When and where the home world is chosen is TBD (Q26).
