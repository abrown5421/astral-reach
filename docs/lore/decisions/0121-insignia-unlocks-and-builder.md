# 0121 — Insignia unlocks and the builder

Status: Accepted
Date: 2026-12-28
Area: Design
Amends: [0120](0120-account-menu-and-insignia.md) (which parts are starter and which are earned; the builder's controls)

## Context
After the first Insignia builder ([AR-0387](../../tickets/done/AR-0387-insignia-builder.md)), every part was a starter part. The developer wants the Insignia to show how long a player has been here and to reward it. They also asked for a simpler builder and a lower save limit. They decided these on 2026-12-28.

## Decision
- **Colors:** every palette color is open from the start and never locked, gold included.
- **Starter parts:**
  - frames: Disc, Shield, Hexagon;
  - fields: Plain, Split, Band;
  - symbols: Four-point star, Five-point star, Planet, Comet, Arrowhead.
- **Earned parts:**
  - Every other part is earned, one for each milestone from 2 to 21 ([milestones](../mechanics/milestones.md)), so a player gains a part at each step up the ladder. Helix is earned by succession.
  - A milestone counts when any of the account's Commanders reaches it, in any galaxy.
  - Like every earned part, they're kept on the account for good (0120).

| Milestone | Part |
|---|---|
| 2 Survey | Orbit (symbol) |
| 3 Landfall | Double disc (frame) |
| 4 Settlement | Quartered (field) |
| 5 Small Colony | Ringed planet (symbol) |
| 6 Outpost | Octagon (frame) |
| 7 Colony | Rings (field) |
| 8 Township | Crescent (symbol) |
| 9 Planetary Society | Compass (symbol) |
| 10 Interstellar Colony | Chevron (frame) |
| 11 System Network | Gear (symbol) |
| 12 Stellar Nation | Hatch (field) |
| 13 Multi-System Nation | Tower (symbol) |
| 14 Sector Presence | Double chevron (symbol) |
| 15 Sector Power | Crystal (symbol) |
| 16 Regional Power | Diamond (frame) |
| 17 Galactic Presence | Starfield (field) |
| 18 Galactic Power | Eight-point star (symbol) |
| 19 Great Power | Atom (symbol) |
| 20 Ascendancy | Sun (symbol) |
| 21 Galactic Empire | Wings (symbol) |
| A successor of yours takes command ([succession](../mechanics/succession.md)) | Helix (symbol) |

- **Locked parts in the builder:** a disabled tile with a lock icon in its top right corner. How to earn it is in its tooltip and its accessible name.
- **No undo and no leave prompt:**
  - The builder has Save and Use initials only.
  - Leaving the page drops unsaved changes, so the player keeps their saved Insignia.
  - A saved Insignia replaces the old one; going back means building it again.
- **Save limit:** 15 Insignia changes an hour per account.

## Alternatives considered
- **Everything open (AR-0387):** rewards nothing.
- **Locked colors, gold above all:** the developer chose all colors open.
- **Account age as the unlock:** rewards waiting, not playing ([0067](0067-hands-on-play.md)).
- **An undo button and a leave prompt:** clutter. Catching the back button would also need a router refactor.

## Consequences
- The part catalog marks the earned parts with their unlock keys (`milestone-2` … `milestone-21`, `first-succession`). Until the milestone engine (E11) and succession (E23) grant them, they show locked to everyone.
- Insignia already saved with a part that's now earned still display; saving again needs the part.
