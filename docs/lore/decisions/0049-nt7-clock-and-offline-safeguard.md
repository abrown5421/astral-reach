# 0049 — The NT-7 clock and the offline safeguard

Status: Accepted
Date: 2026-12-12
Area: Design
Amends: [0047](0047-starting-inventory.md), [0029](0029-favor-system.md)

## Context
0047 set starting NT-7 at ~10–20 game years (10–20 real days). Most players will found around real day 5–8, so the passenger clock would rarely matter. But 1 real day = 1 game year and most players check in about daily, so a short clock risks harm while they're offline.

## Decision

### Starting NT-7: 6–10 game years
- Starting NT-7 keeps all passengers in cryo for **6–10 game years** (6–10 real days), rolled from the seed. A starting value, tuned once the opening arc's length is set (Q38).
- It runs out around the usual time of founding: purposeful players rarely feel it; slow or cautious ones must wake passengers and manage food.
- Relief valves: refining NT-7 from residual ore (always available), hunting, and the food guarantee ([0048](0048-food-guarantee.md)).

### Absence can't cause collapse
- **A long absence alone can never cause collapse.** (This was proposed in [factions and favor](../mechanics/factions-and-favor.md); it's now accepted.)
- **Applied to starvation:** while a player is offline, passengers can be woken (by standing orders) and food can run low, but **starvation can't take their people all the way to collapse** until the player has logged in and had a chance to respond.

## Consequences
- Technically, lazy resolution applies a **favor floor** to absence-driven losses: they stop short of collapse until the player's next session. The floor's value belongs with the other favor numbers (Q57).
- Neglect while the player is present still has full consequences.
