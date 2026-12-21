# 0030 — Living NPC factions: seeded history plus reactions

Status: Accepted
Date: 2026-12-11
Area: Design + Technical

## Context
Open question Q21: do NPC factions act on their own? The developer wants a living galaxy but is wary of the technical cost. The architecture forbids background jobs and resolves everything lazily ([0002](0002-time-model.md), [0006](0006-tech-stack.md)).

## Decision
NPC factions act on their own through two layers:

1. **Seeded history (baseline).** Each NPC faction's rise, decline, expansion, wars with other NPC factions, and drifting opinions are a **deterministic function of the galaxy seed and game time**. Any faction's state at any moment can be calculated directly, with no step-by-step simulation.
2. **Reactions (for factions in contact with Commanders).** Factions that have contact with a Commander also **react to events**: war declared on them, broken treaties, favor changes, A.R.I. activity. Their reactions are scheduled as ordinary **timers** (e.g. "raid holding Y in 2 game years") and resolved lazily like everything else.

**Player actions override the baseline.** If a Commander's actions contradict the seeded history (e.g. destroying a faction destined to rise), the stored change wins.

## Alternatives considered
- **Static factions:** no cost, but a frozen galaxy.
- **Seeded history only:** nearly free and alive, but can't react to players.
- **Full simulation of every faction:** richest, but needs always-on background workers or huge catch-up computations (a week away is 7 game years for every faction). Breaks the stateless, no-background-jobs architecture. Can be revisited later through a new decision if the game grows.

## Consequences
- Compute cost grows with the number of factions **in contact with Commanders** (bounded by 25 Commanders per galaxy), not with galaxy size.
- Needs a set of deterministic **reaction rules**, shaped by faction and species traits from the [life model](../world/life-and-civilizations.md).
- Factions' opinions of each other shift over time, as [0029](0029-favor-system.md) requires: seeded drift plus player-caused changes.
- Events in a galaxy are ordered by game time on the server, so several Commanders affecting one faction stay consistent.
