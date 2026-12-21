# 0023 — The vessel's departments

Status: Accepted, amended by [0024](0024-additional-departments.md) (adds Communications, Mining and Refining, Tactical), completed by [0101](0101-finishing-the-tickets-and-defaults.md)
Date: 2026-12-11
Area: Design

## Context
Open question Q7. The Commander acts through departments ([vision](../00-vision.md)), and the opening arc starts with a call from Engineering ([0021](0021-opening-arc.md)).

## Decision
The expedition vessel has five departments:

- **Engineering:** ship movement, NT-8 and NT-9 reserves, the jump drive, life support, ship systems.
- **Science:** R&D; surveying planets, systems, and stars; categorizing species; planetary readings.
- **Medical:** healing crew, and healing NPCs as diplomacy.
- **Telemetry:** navigation through star mapping, system knowledge, orbital dynamics, and sector understanding.
- **Admin:** crew handling, living quarters, distribution of food and resources to the crew.

Details: [departments](../mechanics/departments.md).

## Consequences
- **Proposed:** Telemetry plots courses and Engineering executes and fuels them; a jump uses both.
- Opening arc mapping: navigation calibration belongs to **Telemetry**, not Science (updated in [opening arc](../mechanics/opening-arc.md)).
- Combat and defense, mining and refining, and diplomacy and communication have no department yet (Q45).
- Admin's food and resource distribution implies crew supplies are a resource to manage, which ties into Q9 (what limits the vessel).
