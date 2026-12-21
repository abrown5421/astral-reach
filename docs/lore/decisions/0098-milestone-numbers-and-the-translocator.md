# 0098 — Milestone numbers and the Translocator

Status: Accepted
Date: 2026-12-21
Area: Design
Resolves: Q96
Completes: [0066](0066-milestones.md) (requirements per milestone; unlocks for 16, 19 and 20)
Related: [0005](0005-shared-galaxy-pve.md), [0011](0011-home-world-and-hold-strength.md), [0016](0016-nutrillium-and-travel.md), [0061](0061-no-unwinnable-states.md), [0065](0065-the-home-world.md), [0068](0068-logistics.md), [0069](0069-structures-and-colony-building.md), [0077](0077-trade.md), [0090](0090-ticket-writing-process.md)

## Context
[0066](0066-milestones.md) set the milestone model (one core requirement plus any 2 of 3 paths) and left the amounts, the criteria for 16–21, and the unlocks for 16, 19 and 20 to Q96. [0090](0090-ticket-writing-process.md) settles Q96 during E11, because many systems depend on it. The developer added a legendary late-game gadget for instant transport, built from three schematic pieces.

## Decision

### M1. What the measures count
- **Population:** awake people of the civilization: crew, colonists, soldiers and integrated conquered peoples. Passengers in cryo don't count.
- **Expansion:** total holdings, settled or conquered.
- **Development:** two numbers, both needed: **structures built** (Mark II counts 2, Mark III counts 3) and **departments at a given level or higher**.
- **Influence:** the number of distinct **Influence Partners**: Enclaves at Friendly favor or better, and any Enclave or Commander with whom the Commander has an alliance or a standing trade agreement. Each partner counts once. Some milestones also need a number of the partners to be Interstellar Powers, sometimes at Allied.
- **Milestones 1–5 have a core requirement only** (the guided opening). The 2-of-3 paths begin at milestone 6.

### M2. Requirements per milestone

| # | Name | Core requirement | Expansion (holdings) | Development (structures; departments at level) | Influence (partners) |
|---|---|---|---|---|---|
| 1 | Expedition | Start | — | — | — |
| 2 | Survey | Arrival system mapped (or Landfall, [0066](0066-milestones.md) 49b) | — | — | — |
| 3 | Landfall | Home world founded | — | — | — |
| 4 | Settlement | First wave awake and first harvest | — | — | — |
| 5 | Small Colony | Population 500 | — | — | — |
| 6 | Outpost | First holding | 2 | 15; 3 at L2 | 1 |
| 7 | Colony | Population 1,500 | 3 | 25; 5 at L2 | 2 |
| 8 | Township | Population 3,000 and 20 structures on the home world | 4 | 40; 3 at L3 | 3 |
| 9 | Planetary Society | 40 structures on the home world, 3 of them Mark II | 5 | 55; 6 at L3 | 3 |
| 10 | Interstellar Colony | A holding in another system | 6 | 70; 8 at L3 | 4 |
| 11 | System Network | Holdings in 3 systems | 8 | 90; 3 at L4 | 5 |
| 12 | Stellar Nation | Population 12,000 and holdings in 4 systems | 10 | 110; 5 at L4 | 6 |
| 13 | Multi-System Nation | Holdings in 6 systems | 13 | 135; 8 at L4 | 7 |
| 14 | Sector Presence | Holdings in 6 systems of one sector | 16 | 160; 10 at L4 | 8 |
| 15 | Sector Power | Holdings in 10 systems and population 40,000 | 20 | 200; 12 at L4 | 9, including 1 Interstellar Power |
| 16 | Regional Power | Holdings in 3 sectors | 25 | 250; 3 at L5 | 10, including 1 Interstellar Power |
| 17 | Galactic Presence | A holding 3,000 ly or more from the capital | 30 | 300; 5 at L5 | 12, including 2 Interstellar Powers |
| 18 | Galactic Power | Holdings in 5 sectors and population 100,000 | 38 | 370; 8 at L5 | 14, including 2 Interstellar Powers at Allied |
| 19 | Great Power | Holdings in 7 sectors and population 180,000 | 46 | 450; 10 at L5 | 16, including 3 Interstellar Powers |
| 20 | Ascendancy | Holdings in 9 sectors and population 280,000 | 55 | 540; 12 at L5 | 18, including 3 Interstellar Powers at Allied |
| 21 | Galactic Empire | Holdings in 12 sectors and population 400,000 | 65 | 650; all 12 departments at L5 | 20, including 4 Interstellar Powers at Allied |

- **No core requirement needs Influence**, so the military route to Galactic Empire stays open ([0066](0066-milestones.md) 49f).
- **Two paths are always available.** A start with no nearby Enclaves, or a galaxy with only 4 Interstellar Powers, never blocks a milestone (design rule 11). Favor is per Commander, so Interstellar Powers aren't exclusive; neither is presence in a sector (about 80 sectors, [0094](0094-galaxy-shape-and-generation.md)).
- These values go in the tuning module as settled. Changing them after playtesting against the pace in [0066](0066-milestones.md) 49e takes a new decision.

### M3. The Translocator (developer's change)
Milestones **16, 19 and 20 each unlock one Translocator Schematic piece.** With all three, the Commander can build the **Translocator**, a legendary device that moves goods and people **instantly** between the civilization's own holdings. It makes late-game civilizations near god-like in reach, while keeping the shared-galaxy rules intact:
- **Built from a Core and Anchors.** The **Translocator Core** is built once, at the capital. **Translocator Anchors** are built at holdings; a transfer goes from one Anchor (or the Core) to another. Both are structures ([0069](0069-structures-and-colony-building.md)) with very high recipes in rare materials.
- **High running cost.** Each transfer costs **NT-9**, scaled by mass and distance. Haulers and Routes stay the cheap everyday option, so logistics keeps its puzzle ([0068](0068-logistics.md)).
- **Goods and civilians only.** No forces, ships, soldiers or Commander go through it. Instant strikes would bypass war declaration and the protections for newer players (shared-galaxy rules 3–5).
- **Own holdings only.** It never reaches another Commander's or an Enclave's territory; Galactic Empire still grants no power over other Commanders ([0066](0066-milestones.md) 49f).
- **Vulnerable like any holding.** An Anchor goes offline while its holding is in battle and is lost with the holding. Raids and sieges keep their meaning.
- **Public.** Anyone who has detected the Commander can see they have a Translocator. Building it earns an entry in the galaxy's history.
- Milestone 16 keeps its other unlocks (naming the dominion and its currency; the Mint, [0077](0077-trade.md)).

### M4. Story beats
The milestone engine carries a hook for A.R.I. story beats. Which milestones carry them waits on Q11.

## Alternatives considered
- **Paths from milestone 1:** the opening is guided ([0025](0025-story-spine-and-milestones.md)); paths there would only be noise.
- **Influence in late core requirements:** would make diplomacy mandatory for Galactic Empire, against 49f.
- **Counting cryo passengers as population:** milestones 5–7 would come for free.
- **Separate unlocks for 19 and 20** (issuing Galactic Appeals; a Great Work): the developer preferred one legendary goal spread across the late milestones.
- **A Translocator that carries forces or reaches anywhere:** breaks war declaration timing and the protections for newer players.

## Consequences
- Q96 is resolved. Translocator numbers (recipes, NT-9 cost per mass and distance, Anchor limits) join **Q97** (logistics numbers).
- The Translocator is built in E22 (Logistics) on top of structures (E21); E11 registers the three schematic unlocks.
- New terms: Influence Partner, Translocator, Translocator Core, Translocator Anchor, Translocator Schematic.
