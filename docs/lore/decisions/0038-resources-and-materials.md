# 0038 — Resources and materials

Status: Accepted, completed by [0102](0102-the-nutrillium-ladder.md)
Date: 2026-12-11
Area: Design
Resolves: Q67 (with follow-ups Q69–Q77)
Related: [0018](0018-nutrillium-ore-and-refining.md), [0011](0011-home-world-and-hold-strength.md), [0010](0010-permanent-galaxies-neglect-decay.md)

## Context
Commanders need materials to mine, harvest, refine, process, and stockpile, so they can build things that extend their foothold, trade, and diplomacy. The developer described the feel as a collecting-and-crafting loop: hoard materials, use them to build outright, or refine them into better things.

## Decision

### Starting inventory (67a)
- **Each material has its own starting amount.** Many start at zero.
- **Every Commander starts with NT-7, NT-8, and NT-9.** NT-8 and NT-9 amounts are already set ([0036](0036-quick-resolutions-batch-1.md)); NT-7 and other starting amounts are open (Q77).

### Real and invented (67b)
- About **80% real** materials (iron, water, helium, oxygen, …) and **20% invented** alien materials (like Nutrillium).

### Categories (67a)
The master list (Q76) will include at least:
- **Nutrillium:** ore and NT-1 to NT-9.
- **Life support and crew sustenance:** water, oxygen, nitrogen, hydrogen, carbon, medical supplies (Q70), food (Q69).
- **Structural and engineering stock:** aluminum; titanium and steel alloys; polymers, resins, and carbon/aramid composites; copper, gold, and silicon/solder stock; lubricants, coolants, and industrial gases.

### Processing (67c)
- **Three tiers: raw → refined → components.**
- **Each material has its own processing path.** Some need refining before they're useful (metal ore → metal). Some are usable as harvested (e.g. wood). Some branch: one raw material can be refined different ways into different products (e.g. silica → silicone, or through another process → plastic).
- Materials are **hoarded** and then either **used to build directly** or **refined** first.
- **Recipes** combine materials into **components and structures** that grant abilities: e.g. a refining machine left running on a planet, or metal to repair a ship.
- **NT-1 to NT-6 can be stockpiled** but are worth far less than NT-7 to NT-9. This leaves room to give them uses later.

### Sources (67d)
1. Planets and moons, by their physics.
2. Asteroid belts.
3. Gas giants.
4. Salvage (derelicts, battle debris, lost holdings).
5. Unclassified Life (harvesting Ferals).
6. Enclaves (trade-only goods).
7. **Plunder:** a Commander who declares war and wins combat is rewarded with materials taken from the defeated. (Rules in Q74.)

### Depletion and regrowth (67e)
- **Deposits run out.** They **regrow over time**; **rarer materials regrow more slowly.**
- Deposits are procedural, so no two galaxies share a layout: players **explore to find** materials rather than memorize where they are.
- *Direction:* more advanced harvesting equipment makes deposits regrow faster. (Details, and how "regrowth" reads physically for minerals, in Q75.)
- **Residual Nutrillium ore is unchanged** ([0022](0022-stranding-recovery.md)): always present in every system.

### Ownership (67f)
- **Anyone can mine anywhere.**
- Mining in **someone else's territory** is an act with consequences: it affects favor with that Enclave (and ripples), or relationships with that Commander.
- **Unowned deposits** exist, and mining them has **no consequences.**

### Collection over time (67g)
- **At the start, mining is done by the Mining and Refining department aboard the vessel.**
- As the foothold grows, options change: e.g. **extractors** the player builds from materials on a moon they control.
- **The progression loop:** mine trace amounts from the ship → establish a foothold → grow → gain a moon with ore → build an extractor → improve extraction → build better extractors → …
- All collection runs on lazy timers, so it continues while the player is offline.

### Storage (67h)
- **Kept light.** Hoarding is allowed but **costs capacity.**
- **Capacity grows through milestone progression** (Q49), not as a separate upgrade system.

### Location and logistics (67i)
- **Stockpiles are tied to places.** Materials harvested on planet A aren't available on planet B or moon C until they're moved there.
- **Logistics** (moving materials between holdings) requires travel, and **improves through unlocks.** Its stages, and whether it's a department, are open (Q71).

### Raids and wealth (67j)
- **Stockpiles can be raided**, following hold strength: frontier stockpiles are most at risk; the home world's are safe.
- **Wealth attracts attacks.** Large stockpiles make Hated, Hostile, and Unfriendly Enclaves **more likely to attack unprovoked**; small stockpiles make them less likely. (Rule in Q74.)

### Rarity and guarantees (67k)
- **Every starting region is guaranteed the basic materials**, on top of the arrival system's repair guarantee.
- **Rare materials become more common farther from starting regions.**

### Inactivity (67l)
- A stockpile is **lost only with its holding**, and is **left behind as salvage** anyone can recover.

## Consequences
- Generation must place deposits from the seed and by physics; **depletion is a stored change** (amount taken and when), and **regrowth is computed lazily** from that time, like any timer.
- Depletion is public: every Commander in the galaxy sees a deposit someone else mined.
- Plunder and wealth-driven attacks need protections for newer Commanders (CLAUDE.md shared-galaxy rule 5); see Q74.
- Details live in [resources](../mechanics/resources.md).
