# 0095 — Life generation: amounts, archetypes and history

Status: Accepted
Date: 2026-12-21
Area: Design + Technical
Builds on: [0030](0030-living-npc-factions.md), [0032](0032-life-layers-and-enclaves.md), [0036](0036-quick-resolutions-batch-1.md) (Q60), [0094](0094-galaxy-shape-and-generation.md)
Related: [0009](0009-galaxy-lifecycle-and-encounters.md), [0047](0047-starting-inventory.md), [0059](0059-combat.md), [0061](0061-no-unwinnable-states.md), [0064](0064-nutrillium-hybrids.md), [0085](0085-uplift.md)

## Context
Canon set the six layers of life, three Enclave types, UL dispositions, "physics shapes life", seeded history plus reactions ([0030](0030-living-npc-factions.md)) and three never-generate rules, but not how much life, which archetypes, how traits are modeled, where life is generated, how history is computed, or how close life comes to the starts.

## Decision

### L1. How much life
- Thousands of species per galaxy, mostly Unclassified Life.
- About **10–15% of worlds** bear life.
- About **50–80 Enclaves** per galaxy: about 60% pre-spacefaring, 30% Local Spacefarers, and **4–8 Interstellar Powers**.
- Most starting regions have at least one Enclave within sector range.
- All provisional, tracked as **Q116**.

### L2. Enclave archetypes
The seed picks each Enclave's **archetype**, then rolls its traits within the archetype's ranges, shaped by its home world. Sixteen archetypes to start:

| Archetype | In short |
|-----------|----------|
| **Hive Collective** | One mind across many bodies |
| **Merchant Houses** | Trade dynasties under formal law |
| **Theocracy** | Ruled by faith and its keepers |
| **Warrior Caste** | Status through strength and battle |
| **Scholar Council** | Ruled by knowledge and its keepers |
| **Nomad Fleets** | Always moving; no fixed home |
| **Machine Collective** | Synthetic minds, networked |
| **Isolationists** | Closed borders, wary of outsiders |
| **Agrarian Commune** | Communal, land- and farming-centered |
| **Federation** | Many member peoples under shared rules |
| **Oligarchy** | A few powerful families or bodies rule |
| **Mystic Wanderers** | Seekers bound by ritual and journey |
| **Syndicate** | An underworld society run by cartels, smugglers and fixers, thriving on black-market leverage rather than formal law |
| **Penal Colony** | Descendants of exiles, dissidents or forgotten prisoners who built a harsh, meritocratic society out of necessity |
| **Scavenger Clans** | Tribal or feudal salvagers and tinkers living in ruins and wreckage |
| **Symbiotic Biosphere** | A people biologically merged with their world's apex flora or fauna: living tools, bio-domes, pheromone networks |

- **World affinities:** each archetype has worlds it favors, which weight the pick by the home world's physics. Examples: Syndicates favor tidally locked worlds, ringed planets and high-radiation zones where legitimate supply lines break down; Penal Colonies favor high-gravity, hyper-arid or toxic worlds where survival is the filter; Scavenger Clans favor low-gravity husks, shattered moons and magnetically volatile worlds that pull in debris; Symbiotic Biospheres favor dense jungle worlds, spore-heavy atmospheres and ocean abysses.
- **Scavenger Clans live in wreckage that exists in the galaxy:** ruin and anomaly sites ([0094](0094-galaxy-shape-and-generation.md)), Enclaves that fell in seeded history, and debris from past wars between NPCs. There is no precursor race.
- **Penal Colonies are alien exiles.** Each has a seeded link to the Enclave that exiled it, which may still exist or may have vanished (no humans besides A.R.I. and the Commanders' people, [0032](0032-life-layers-and-enclaves.md)).
- Any archetype can be any Enclave type, weighted (a pre-spacefaring Nomad people roams its own world).
- The list can grow; each archetype is data in the sim.

### L3. Trait model
- Every trait is tagged **mechanical** (read by a rule) or **descriptive** (feeds text); traits that are neither are cut.
- The overlapping fields in the life model sketch are merged; units are explicit.
- The Zod schemas in `packages/sim` become the definition; the sketch becomes reference only.

### L4. Where life is generated
- **Galaxy level:** Enclave civilizations (home systems, territories, archetypes), because Interstellar Powers span sectors.
- **Per body, on demand:** biospheres, species and populations.

### L5. Seeded history
- Each spacefaring civilization has a seeded timeline: **era curves** (rise, peak, decline), **territory as a function of time**, and **dated events** (wars between NPCs, splits, collapses), all computable for any moment without stepping through time.
- Pre-spacefaring Enclaves are static until something changes them.
- Reactions to Commanders, and player-caused changes that override the timeline, follow [0030](0030-living-npc-factions.md).

### L6. Life near the starts
- The **arrival system** may hold UL and pre-spacefaring Enclaves, or nothing ("every start differs").
- No spacefaring territory inside the arrival system; a Local Spacefarer may border a starting region; no Interstellar Power inside one.
- Hostile UL in the arrival system is capped so it can hurt but never trap a player (design rule 11).
- Huntable life is seeded; starts without it rely on the food guarantee ([0047](0047-starting-inventory.md)).

## Alternatives considered
- **Fully generated personalities without archetypes:** harder to read and to write templates for ([0036](0036-quick-resolutions-batch-1.md) chose archetypes).
- **A precursor race behind the ruins:** a large new piece of lore; existing ruins and history give Scavenger Clans their wreckage.
- **Stepping history forward in time:** costs grow with game age; closed-form timelines don't.

## Consequences
- New numbers question **Q116**.
- New terms: Enclave Archetype, World Affinity, Era Curve.
