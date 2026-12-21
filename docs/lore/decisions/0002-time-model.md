# 0002 — Time model: active sessions plus real-time timers

Status: Accepted
Date: 2026-12-09
Area: Design + Technical

## Context
Open question Q3. The main experience is a 2–4 hour active play session. Some activities should also take real-world time and keep going while the player is away. Example: a planetary survey takes 6 real hours. The player can keep playing while it runs, or log out and come back 6 hours later to find it finished.

## Decision
The game uses two kinds of time:

1. **Active play:** instant or short actions the Commander takes during a session (navigating, giving orders, reading reports, making decisions).
2. **Real-time timers:** long operations (surveys, travel, construction, research, etc.) with a start time and a duration in real time. They finish whether or not the player is online.

Timers are **resolved lazily**. Nothing runs while the player is away. A timer stores `startedAt` and `duration`. Whenever the game state is loaded or advanced, every timer whose end time has passed is resolved in order of end time, and its effects are applied as if it had finished at that moment.

Every operation's outcome must be computable from its inputs, its seed, and its end time alone, without having been observed while it ran.

## Alternatives considered
- **A server that runs the simulation continuously:** this is what "persistent universe" MMOs do. It needs always-on servers paid for per player, even when nobody is playing. Lazy evaluation gives the same result for a single-player galaxy at almost no cost.
- **Pure turn-based play with no real time:** loses the "come back later" loop the design wants.

## Consequences
- There is no "server tick" for single-player. "Persistent" means *the player's galaxy remembers everything and timers keep counting*, not that a live server runs it.
- **Clock trust:** if timers are measured on the client's clock, a player can skip them by changing their system time. In single-player PVE this only affects the player who does it. It becomes a real problem once timers can be sped up with purchases, or once players are compared or interact. Then timers must be checked on a server. In shared galaxies the server's clock is the one that counts ([0005](0005-shared-galaxy-pve.md)).
- Simulation code needs a "catch up to time T" entry point, tested with large time gaps (hours, days, weeks).
- How timers depend on each other (for example, can a survey continue if the vessel leaves?) is a design question for each mechanic.
