# 0021 — The opening arc: repairing the jump drive

Status: Accepted, completed by [0101](0101-finishing-the-tickets-and-defaults.md)
Date: 2026-12-10
Area: Design
Builds on: [0017](0017-travel-and-jump-drive.md), [0020](0020-early-founding.md)

## Context
Open question Q38. The expedition vessel arrives with a broken jump drive (0017). How it gets repaired was undecided.

## Decision

### Locked
- **Repairing the jump drive is the opening arc and the first real challenge.** It requires surveying, mining, refining, and other core activities.
- **The first thing the player learns,** after the exodus and that they're aboard a ship in an unknown galaxy, comes from **a call from Engineering: the jump drive is broken.**
- **Specific parts of the drive are damaged.** Each damaged part teaches something:
  - **Lore:** Nutrillium, NT-9, and the different behaviors.
  - **Mechanics:** surveying, mining, refining, and related activities.
- **Every arrival system contains a derelict ship broadcasting a distress beacon.** Salvaging parts from its jump drive is an optional **shortcut** through the repair, and it comes with **significant threat** to balance the reward.

### Direction, not locked
- **Repair in stages:** the more of the drive is repaired or upgraded, the further it can jump. This is the preferred direction, but the number of stages, their ranges, and how each is reached are intentionally left open.

## Consequences
- The opening arc is the tutorial. It teaches the main activities through story instead of instruction screens.
- The generator must place a reachable derelict in every arrival system, along with the resources for repair without the derelict (CLAUDE.md design rule 9).
- If staged repair is adopted, jump range becomes a progression path that slows early expansion and keeps encounters rare ([0009](0009-galaxy-lifecycle-and-encounters.md)).
- Details are tracked in [opening arc](../mechanics/opening-arc.md) and open questions Q38 and Q43.
