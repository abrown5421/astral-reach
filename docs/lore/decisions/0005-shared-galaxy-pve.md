# 0005 — PVE-first shared galaxies with rare player encounters

Status: Accepted, amended by [0012](0012-commander-communication.md) (asynchronous-only rule applies to gameplay actions, not chat)
Date: 2026-12-09
Area: Design + Technical
Supersedes: [0003](0003-multiplayer-scope.md)

## Context
[0003](0003-multiplayer-scope.md) made single-player the launch scope and treated multiplayer as a vague "maybe later." Further discussion clarified the intent: the game is mostly PVE, but Commanders share galaxies and occasionally run into each other. A player might find a planet or system held by another player instead of by the game. Those encounters can lead to cooperation, diplomacy, or combat.

The developer's main constraint is no large upfront cost. The game must run for free until a paying player base exists to fund expansion.

## Decision

### Design
- **PVE is the main experience.** Most play is the Commander dealing with the galaxy itself: exploring, surveying, settling, and meeting civilizations controlled by the game (NPCs).
- **Galaxies are shared.** Several Commanders live in the same galaxy. It's vast and they start far apart, so **meeting another player is rare and memorable**, not constant.
- **Player encounters support the full range of interaction:** contact, diplomacy and agreements, cooperation, and combat (PVP).
- **All multiplayer is asynchronous.** Interactions play out over minutes to hours (messages, proposals, fleets in transit, timed operations). The game's rules resolve combat. No interaction ever depends on live reflexes or both players being online at once.
- **Real-time multiplayer is permanently out of scope.**

### Shared-galaxy design rules
Every mechanic must hold up under these rules from day one, including during solo development:

1. **One clock for everyone.** No pausing, no save reloading, no speeding up time. Real time passes the same for every Commander.
2. **Changes are public.** Anything a Commander changes in the galaxy (colonizing, mining, building, destroying) is a change other Commanders can see.
3. **Asynchronous interaction only.** Interactions between Commanders and other civilizations are measured in minutes to hours.
4. **The rules resolve conflict.** Combat and contested outcomes come from the simulation, not from live player control.
5. **Protections are part of the rules.** The design must stop established players from preying on new ones (details are an open question).

### Infrastructure: pay only once players arrive
- **Server-authoritative in the end.** In a shared galaxy, the server's clock and the server's copy of the simulation decide the true state. Running the simulation as a pure module (CLAUDE.md architecture rules) means the same code runs in the browser and on the server.
- **Serverless, not always-on.** Each player action is one request, handled by a serverless function backed by a managed database. Nothing runs, and nothing costs money, between requests. Timers resolve lazily ([0002](0002-time-model.md)), using server time.
- **Staged growth:**
  1. **Development:** everything runs locally. $0.
  2. **Launch:** a managed backend's free tier.
  3. **Growth:** paid tier (expected to start around $5–25/month; check current pricing when the time comes), funded by players.

## Alternatives considered
- **Single-player only with maybe-later multiplayer (0003):** mechanics designed for single-player (pausing, reloading saves) can't be added to shared galaxies later, so it risks a redesign.
- **Real-time multiplayer:** needs always-on servers and real-time sync. Too costly and complex for a solo developer, and not needed for this game.
- **Separate PVP-focused design:** works against the PVE-first identity and needs a large active player base.

## Consequences
- A backend is part of the final product. Whether launch starts with shared galaxies or solo galaxies on the server is still open (Q13).
- **Cost grows with active players, not galaxy size**, because galaxies are generated from seeds ([0004](0004-seeded-generation.md)).
- NPC civilizations carry most of the content. Their design matters a lot.
- Cross-Commander interactions must be resolved in time order by the server.
- Player-to-player messaging would bring moderation work. Structured interaction (from a set list of actions) is preferred over free text where possible.
- How rare encounters are depends on things the design can tune: galaxy size, start spacing, and expansion speed.
