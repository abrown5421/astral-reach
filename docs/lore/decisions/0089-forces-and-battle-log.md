# 0089 — Forces and the battle log

Status: Accepted
Date: 2026-12-21
Area: Design + Technical
Resolves: Q90 (the design part; numbers stay in Q90)
Completes: [0059](0059-combat.md) (unit and ship types, how forces are built and crewed, the event list)
Related: [0001](0001-browser-2d-client.md), [0011](0011-home-world-and-hold-strength.md), [0045](0045-ship-to-civilization.md), [0050](0050-losing-the-vessel.md), [0055](0055-department-mechanics.md), [0062](0062-no-win-audit-floors.md), [0066](0066-milestones.md), [0067](0067-hands-on-play.md), [0068](0068-logistics.md), [0069](0069-structures-and-colony-building.md), [0070](0070-colony-simulation.md), [0072](0072-plunder-and-raids.md), [0079](0079-internal-factions.md), [0080](0080-the-line-of-defection.md)

## Context
[0059](0059-combat.md) set the combat model (Integrity, Cohesion, Pressure; phases; orders and doctrine; ship roles of line, escort, support and scout; squad stats). [0069](0069-structures-and-colony-building.md) builds ships at the Shipyard and squads at the Barracks; fleets unlock at milestone 7 ([0066](0066-milestones.md)). Q90 left open what can be built, how it's crewed and maintained, how battles start and the event list. The developer also wants battles that could later be shown in 3D (for example with three.js) without real-time servers, so the battle record must be renderer-neutral.

## Decision

### 90a. Hull classes

| Hull | Role | Unlocks |
|------|------|---------|
| **Scout** | Scout: fast, strong sensors, fragile | Shipyard Mark I (milestone 7) |
| **Corvette** | Escort: cheap, quick, screens larger ships | Shipyard Mark I |
| **Frigate** | Line (light): the workhorse | Shipyard Mark I |
| **Troopship** | Support: carries squads for boarding and landings | Shipyard Mark I |
| **Tender** | Support: repairs and resupplies in the field | Shipyard Mark II |
| **Cruiser** | Line (heavy) | Shipyard Mark II |
| **Carrier** | Support: launches Drone Wings that add pressure from range | Shipyard Mark III |
| **Capital Ship** | Line: flagship-class warship, slow and costly | Shipyard Mark III |

- Before milestone 7, a Commander's forces are the flagship, squads drawn from the crew, and static defenses: enough for derelicts, Ferals and small Enclave fights. PVP is still closed by the grace period.
- Haulers stay unarmed; escorts protect them.

### 90b. Ship designs
- Each hull has **module slots**, a **power budget** and a **mass budget**. Modules: weapons (**kinetic, beam, missile**), point defense, shields, armor, sensors, engines, hangar, troop bay, cargo, repair bay.
- **Light counters:** beams beat armor but weaken in nebulae; kinetics beat shields but need close range; missiles strike from long range but point defense stops them. Battlefield conditions shift which is best.
- **Baseline:** **A.R.I. Standard Designs** for every hull, solid all-rounders.
- A player's design is saved as a **Ship Design**, a tradeable artifact like a Process or a Route.
- **No hidden values:** stats are known; the skill is fitting designs to the enemy and the conditions, using scouting intel. Combat's puzzle stays hacking ([0067](0067-hands-on-play.md)).

### 90c. Ground units
- **Squad types:** **Infantry** (the general force), **Recon** (narrows ground fog of war), **Engineers** (breach, fortify, clear hazards), **Armor** (vehicles: strong in open terrain, weak in dense vegetation and underground).
- **Drone Squads** from a later milestone: no human casualties, so no favor cost when lost; weak to electromagnetic interference; rigid cohesion (never surrender, never adapt).
- **Equipment Kits** fit a squad to conditions (cold, toxic air, high gravity, EMI-hardened comms). They're recipes ([0059](0059-combat.md) 88i). A squad without the right kit fights at a penalty.

### 90d. Static defenses
- Structures with Mark I–III tiers: planetary **turrets**, **shield generators** and **bunkers**; orbital **Defense Platforms**; **Minefields** deployed by Engineering.
- They fight in battles at holdings and provide the prepared-position bonus. They don't change the hold strength formula, which stays tied to distance ([0011](0011-home-world-and-hold-strength.md)).

### 90e. Crew, training and upkeep
- Ships and squads are **crewed by workers** from the population. Anyone serving isn't working elsewhere: that's the real cost of an army. The Tactical department trains them.
- **Veterancy:** units that survive battles gain experience, raising their cohesion.
- **Upkeep:** NT-8 for in-system moves, NT-9 for jumps, food, and maintenance materials.
- **Force Readiness:** unpaid upkeep slowly lowers it, and with it cohesion. Nothing is disbanded or destroyed while the Commander is offline (design rule 11).
- **Reserve:** ships parked at a shipyard cost little upkeep; reactivation takes time.
- **Command Capacity:** a soft limit on fleets at full cohesion, set by Tactical's level and milestones. Fleets beyond it fight at reduced cohesion.
- **Losses:** crew and soldier deaths shrink the population and cost a little favor with the Guard and the Crew ([0079](0079-internal-factions.md)), within the one-tier rule ([0062](0062-no-win-audit-floors.md)). Drone Squads and Drone Wings avoid that cost.

### 90f. Captains
- From milestone 7, each fleet or ground force can have a named **Captain**: a benefit and a drawback, ages, can die in battle, replaced from 3 candidates, like department heads ([0055](0055-department-mechanics.md)).
- Without a Captain, the Tactical head leads at a small cohesion penalty.
- Captains give battle reports their characters.

### 90g. How battles start
- Fleets move like other ships (NT-8 in-system, NT-9 jumps) and are seen through Detection.
- A battle starts when hostile forces share a system and either side has orders or doctrine to engage. Defenders get the prepared bonus.
- **Fleet standing orders:** patrol, escort a Route ([0068](0068-logistics.md)), blockade, hold position.
- A faster fleet can try to disengage before contact, so Speed and Scouts matter.
- The War declaration delay and the PVP grace period still apply.

### 90h. Battlefield events (starting list)
- **Automatic:** storm or radiation flare, subsystem failure, commander falls, reinforcements arrive, ammunition runs short, reactor breach, lost comms, hidden hazard found, minefield triggered, drone wing destroyed.
- **Decision:** surrender offer, an opening to exploit, a chance to board a disabled ship, an ally calls for help, civilians in the line of fire, a ceasefire request, a rear guard to cover a retreat, capture or destroy a disabled enemy.
- Each decision is a trade-off; doctrine answers while the Commander is offline. The list can grow.

### 90i. The Battle Log (renderer-neutral)
- **Battle Space:** space battles use a simple plane with depth (range bands and positions); ground battles use the body's regions and plots with their terrain ([0070](0070-colony-simulation.md)).
- Each phase produces a **Battle Log**: **unit tracks** (position and heading over time), an **event stream** (shots with shooter, target, weapon, hit or miss, damage and subsystem; cohesion breaks, retreats, surrenders, captures) and condition changes.
- The log is **regenerated deterministically** from the seed, starting state and orders; only orders and outcomes are stored (architecture rule 6). The API returns the timeline and may cache it.
- **Fog of war per side:** each side receives a view filtered by what its sensors saw.
- **Presentation:** a 2D Canvas tactical view at launch. A three.js 3D battle viewer may come later through its own decision amending [0001](0001-browser-2d-client.md). Ship visuals are built from the seeded Ship Design, so procedural models need no format change.

### 90j. NPC forces
- Enclaves and A.R.I. use the same hull classes and module rules with seeded variants. Enclave ships reflect species traits; A.R.I. ships carry better modules and strong discipline, and Enforcement Battalions ([0080](0080-the-line-of-defection.md)) are built from them.
- Ferals are creatures whose natural traits act as equipment, under the same stats. One system for everyone (design rule 7).

### 90k. Capture and salvage
- Ships are captured by surrender or by a **boarding action** (a small ground battle with a Troopship's squads). A captured ship joins at low cohesion until it's re-crewed and settled, and brings its Ship Design.
- Wrecks and disabled hulks yield components as salvage.
- Capturing A.R.I. ships is attacking A.R.I.: a Defining Act ([0080](0080-the-line-of-defection.md)).

## Alternatives considered
- **Fixed ship types without design:** simpler, but less to play with.
- **Designs with hidden values tested in trials:** would echo the refining puzzle; combat's puzzle stays hacking.
- **Real-time 3D combat:** needs always-on servers, live connections and netcode, and breaks the stateless API, asynchronous play and no-reflexes rules. A 3D viewer of the server-resolved log gives the look without the cost.
- **A hard fleet cap:** blunt; Command Capacity limits stacking through cohesion instead.

## Consequences
- `packages/sim`: hull and module definitions, ship design validation (slots, power, mass), crew assignment from workers, upkeep and Force Readiness, Command Capacity, veterancy, engagement rules, the event list, and deterministic Battle Log generation with per-side fog filtering.
- `apps/api`: an endpoint returning a side's filtered Battle Log; optional caching.
- `apps/web`: a 2D Canvas tactical viewer and a ship designer.
- Recipes for hulls, modules, kits and defenses join Q99.
- Q90 stays open for the numbers: formulas, module stats, costs and build times, upkeep, Command Capacity, veterancy, event odds, the grace period and the milestone gap for "much weaker".
