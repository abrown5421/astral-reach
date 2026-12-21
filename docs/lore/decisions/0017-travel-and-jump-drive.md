# 0017 — In-system vs. interstellar travel, and the broken jump drive

Status: Accepted, completed by [0101](0101-finishing-the-tickets-and-defaults.md)
Date: 2026-12-10
Area: Design
Amends: [0016](0016-nutrillium-and-travel.md) (scope of NT-8; stranding)

## Context
Open questions Q32 (travel distances vs. time scale) and Q36 (starting supply). At 0.75c and 1 real day = 1 game year, NT-8 trips between stars would take real days to weeks.

## Decision
- **NT-8 is for in-system travel only** (moon to planet, planet to planet, out to the system's edge). **NT-9 is for interstellar travel**, through the jump drive.
- **The expedition vessel arrives with a broken jump drive.** The Commander starts confined to the arrival system and works toward repairing it. How is TBD.
- **The vessel arrives with dwindled NT-8 and NT-9.** Scarcity is felt from the start.
- **Jump costs scale with distance** (the NT-9 table in [travel](../mechanics/travel.md)). NT-8 follows a similar scale in AU (proposed numbers).
- **Stranding is possible but never permanent.** Reckless use can strand a Commander; there's always a costly way back. This replaces 0016's "can never be stranded."

## Consequences
- The early game is about one system: survey it, find and refine Nutrillium ore, repair the jump drive.
- **Requirement on the generator:** the arrival system must contain what's needed to repair the jump drive and restock NT-8. No start can be a dead end.
- **Conflict with [0014](0014-founding-the-home-world.md):** the home world may be outside the arrival system, but the Commander can't leave until the drive is repaired. Resolved by [0020](0020-early-founding.md): founding can happen before the repair only if the arrival system has a habitable world.
- The recovery path from stranding is TBD (Q39).
