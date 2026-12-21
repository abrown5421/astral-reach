# 0003 — Single-player PVE first, multiplayer as a later expansion

Status: Superseded by [0005](0005-shared-galaxy-pve.md)
Date: 2026-12-09
Area: Design + Technical

## Context
Open questions Q4 (multiplayer shape) and Q5 (scale). The original pitch says "multiplayer," and PVP is appealing. The concern is that a solo developer may never recover the cost, infrastructure, and expertise a multiplayer launch requires.

## What multiplayer actually costs
The concern is well founded. The biggest cost is **engineering and operations time**, more than server bills:

| Model | Hosting cost | Extra engineering |
|-------|--------------|-------------------|
| **Single-player, local saves** | ~$0 (static site hosting) | None |
| **Single-player + cloud saves/accounts** | ~$0–25/mo (managed backend free tiers) | Auth, save sync, versioned save migrations |
| **Asynchronous multiplayer** (indirect contact: leaderboards, finding other players' derelicts or signals, sharing seeds) | Low; same backend | Shared data, light moderation, server-checked timers |
| **Shared galaxy, PVE co-op or PVP** | Grows with players; always-on servers | Server-authoritative simulation, concurrency, anti-cheat, balance, griefing and moderation, **and enough players to fill servers** |

PVP has one extra trap: it needs enough concurrent players. An empty PVP server is worse than a good single-player game. The usual path is to build an audience with single-player first, then add multiplayer.

## Decision
- **Launch scope: single-player PVE. One Commander per galaxy.** The challenge comes from the galaxy itself (environment, scarcity, NPC or AI threats, the unknown), not from other players.
- **The architecture keeps multiplayer possible** at low cost now:
  1. The simulation is a **pure, deterministic, framework-independent module** with no UI, browser, or storage dependencies. Today it runs in the browser. Later the same code can run on a server to make it authoritative.
  2. Game state changes **only through explicit commands** (e.g. `StartSurvey`, `PlotCourse`), never through direct mutation from UI code. Commands can later be sent to a server for validation without redesign.
  3. State is **serializable and versioned**, so saves can move from local to cloud.
- **Planned expansion path** (each step is its own future decision, triggered by player interest):
  1. Cloud saves and accounts.
  2. Asynchronous multiplayer: shared leaderboards, finding traces of other Commanders, sharing galaxy seeds.
  3. Shared galaxies with a **capped number of Commanders per galaxy** (instanced, not one giant world). Co-op or PVP is decided then.

## Alternatives considered
- **Multiplayer from day one:** highest cost and risk, slowest path to a playable game, and it needs an audience that doesn't exist yet.
- **Single-player with no thought for multiplayer:** cheapest now, but probably means a rewrite later. The three architecture rules above cost little and avoid that.

## Consequences
- The vision's "multiplayer" pillar becomes a **long-term goal**, not a launch requirement. See [00-vision.md](../00-vision.md).
- "Persistent" at launch means each player's galaxy is saved permanently and its timers keep counting ([0002](0002-time-model.md)).
- Content and difficulty have to come from PVE systems. That makes the depth of procedural generation and NPC/environment design more important.
