# 0045 — From ship to civilization

Status: Accepted
Date: 2026-12-12
Area: Design
Resolves: Q81
Amends: [0040](0040-food-medicine-logistics.md) (departments, food), [0042](0042-medical-numbers.md) (hunting exposure), [0044](0044-material-list-additions.md)

## Context
The early game is a ship captain exploring one system; the late game is a head of state running diplomacy, policy, and logistics across systems. Some things (hunting, farming, logistics) matter hugely later but make little sense on a ship. The game needs to cross that gap without becoming two games.

## Decision

### 81a: one interface that grows
- **One HUD frame for the whole game.** New panels and map zoom levels **unlock with milestones**; nothing is swapped out, only added.

### 81b: the flagship
- **The expedition vessel stays for the whole game as the Commander's flagship.** The Commander can always explore in person; fleets grow around it.

### 81c: departments keep their names
- Departments **keep their names and widen their scope**: ship → home world → holdings across systems. (At most a cosmetic title change.)

### The principle: departments appear when the need appears
A department exists once there's something for it to do.

### 81d: Hunting and Farming (developer's version)
- **Hunting is available from the start.** Early on, the crew can **hunt on planets.**
- **Hunting on an alien world and eating alien meat expose the crew to disease** ([medicine](../mechanics/medicine.md)).
- **Farming unlocks at founding.**
- **Before founding, food comes from ship stores and hunting.** No hydroponics.

### 81e: carrying out policy at scale
- **Department heads, governors for each holding, and standing orders.** Governors are characters with traits, described by the writing layer like successor candidates.

### 81f: four interface stages, tied to milestones

| Stage | Adds |
|-------|------|
| **Vessel** (before founding) | The bridge, the system map, departments as crew stations, task timers |
| **Home system** | The home world's colony view, Farming, the first structures |
| **Sector** | The sector map, holdings, governors, supply routes, fleets |
| **Galactic** | The galaxy map, policies, a diplomacy overview, large-scale logistics |

### Control shifts from tasks to policies
Early, the Commander gives specific orders ("survey moon 3"). Later, they set priorities and rules ("food production first," "keep this route stocked") that department heads, governors, and standing orders carry out. Doing becomes deciding.

### 81g: exploration never ends
The frontier keeps moving. Late game, the Commander explores with the flagship or sends scouts.

## Consequences
- **Departments:** ten at the start (the nine, plus Hunting); **Farming** joins at founding, for eleven.
- **Hunting exposure:** hunting native fauna (not only Ferals) uses the 10% base chance; **eating hunted alien meat** is a new exposure *(proposed base chance: 4%)*.
- Ship food stores are finite, so starting food (Q77) sets how long a Commander can go before hunting or founding.
- Open: whether Logistics, which has little to do on a single ship, should also wait for its need (Q82).
