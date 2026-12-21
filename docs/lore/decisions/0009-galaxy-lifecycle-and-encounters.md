# 0009 — Galaxy lifecycle and player encounters

Status: Accepted, amended by [0010](0010-permanent-galaxies-neglect-decay.md) (§6: neglect decay replaces dormancy) and [0011](0011-home-world-and-hold-strength.md) (§5: home world and hold strength replace core colonies), completed by [0096](0096-lifecycle-details.md)
Date: 2026-12-09
Area: Design + Technical
Amends: [0007](0007-galaxy-capacity.md) (how players get a galaxy, and full galaxies)

## Context
[0005](0005-shared-galaxy-pve.md) set the goal: PVE-first, with rare but meaningful player encounters. [0007](0007-galaxy-capacity.md) capped galaxies at 25 Commanders but left open how players are assigned, what keeps encounters rare, and how PVP works (Q15, Q17, Q18, Q19, Q23).

The guiding principle: **rarity comes from how the galaxy is built, not from settings.** Distance, travel time, and the galaxy's lifecycle make encounters rare automatically, instead of relying on players avoiding each other.

## Decision

1. **Seeds are hidden from players.** "Begin Expedition" puts the player into a galaxy chosen by the server. Each galaxy has a generated name. Friends join each other through **invite codes** while a galaxy is enrolling.
2. **Enrollment windows.** A galaxy accepts new Commanders until it's full (25) or its window ends, whichever comes first. Then it closes to newcomers for good, and new players go to a newer galaxy. Places are never refilled. Everyone in a galaxy started at about the same time.
3. **Geography makes encounters rare.** Each galaxy reserves 25 widely spaced **starting regions**. The arrival-system and nearby-systems stages are pure PVE by construction. Contact becomes possible only at sector and galaxy scale.
4. **Encounters build up in stages:** traces → detection → first contact → an ongoing relationship. Player and NPC civilizations use **the same encounter and diplomacy system**. Another Commander is a civilization controlled by a person.
5. **PVP guardrails:**
   - Any Commander can declare war on a civilization they've contacted. Hostile actions start only after a **delay**.
   - **Standing orders** let departments defend while the Commander is offline; the rules resolve combat.
   - **Losses have limits:** the home system and core colonies can't be taken. Frontier holdings, territory, and resources can.
   - Cooperation is designed to pay off more often than conflict does (shared star charts, regional resources, galaxy-scale PVE threats).
6. **Inactive Commanders become content.** After long inactivity, a civilization goes **dormant**: protected and frozen. If the player never returns, it decays into **derelicts** other Commanders can explore.

Detailed rules live in [world/galaxy-lifecycle.md](../world/galaxy-lifecycle.md) and [mechanics/encounters.md](../mechanics/encounters.md).

## Alternatives considered
- **Galaxies that stay open, plus new-player protection:** new players would land next to veterans; protection rules would get complex and could be exploited.
- **Opt-in PVP / a PVE-only flag:** safer, but takes away the tension of first contact. The loss limits protect PVE players' progress instead.
- **Players choose seeds:** exposes an internal detail and scatters players across empty galaxies, so encounters would rarely happen.
- **Unlimited war stakes (players can be eliminated):** works against the PVE-first identity; losing to another player must never end someone's game.

## Consequences
- Galaxies work at **any** population, including one Commander. PVP never needs a minimum number of players.
- The encounter system is built and tested against NPC civilizations first; player encounters reuse it.
- The server needs galaxy assignment (find an enrolling galaxy, create one when none are open) and invite codes.
- Exact numbers (window length, war delay, dormancy timing, spacing) are provisional and tuned through playtesting.
- Whether galaxies ever end is still open (Q16).
