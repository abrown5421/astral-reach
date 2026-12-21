# Combat

Status: Canon (numbers provisional)
Decisions: [0059](../decisions/0059-combat.md), [0089](../decisions/0089-forces-and-battle-log.md)
Related: [encounters](encounters.md), [departments](departments.md), [opening arc](opening-arc.md#the-derelict-0057)

Combat is part of the one encounter system: Enclaves, A.R.I., Ferals and Commanders all fight under these rules. It's resolved by the simulation, asynchronously, from orders and doctrine. There's no live control.

## Pillars

1. **Cohesion over health.** Winning means breaking the enemy's ability or will to fight, not necessarily destroying it.
2. **Orders over micromanagement.** The player commands; they don't pilot or aim.
3. **Environment over raw statistics.** Terrain, atmosphere, gravity, technology and preparation shape the fight.
4. **Emergent events over scripted encounters.** Every battle should produce a story, not just a winner.

## One engine, two presentations

| Shared concept | Space | Ground |
|---|---|---|
| **Integrity** | Hull | Personnel and equipment |
| **Cohesion** | Fleet coordination | Squad morale and command |
| **Pressure** | Being outmaneuvered, under fire | Suppression |
| **Position** | Range, formation | Cover, terrain |
| **Disruption** | Subsystem failures | Communications or command failures |
| **Leaving the fight** | Disengage | Withdraw |

Pressure wears down cohesion. When cohesion collapses, a unit **retreats, surrenders, scatters, is incapacitated, or fights on**, depending on its doctrine and character.

## How a battle runs

1. Each side sets **orders** (or relies on **doctrine**).
2. A **phase** resolves: the sim plays it out deterministically with the seeded RNG.
3. **Battlefield events** happen: automatic ones, and decision events with a window to answer.
4. A **battle report** describes what happened.
5. New orders can be given before the next phase, or doctrine continues.

*(Provisional)* Skirmish: about 3–5 phases of 5–10 minutes. Major battle: about 4–8 phases of 15–30 minutes. Phases are lazy timers; nothing runs between requests.

## Forces

- **Ships:** Integrity, Cohesion, Firepower, Speed, Sensors, and a role (line, escort, support, scout). **Subsystems:** Engines, Weapons, Sensors, Comms, Shields, Life Support, damaged independently. Disabled ships can be captured or salvaged. The flagship can be disabled, never destroyed.
- **Ground squads:** Personnel, Equipment, Training, Cohesion, Doctrine. Equipment decides how well a squad handles the environment.
- **Static defenses** on holdings, stations and derelicts.

### Hull classes ([0089](../decisions/0089-forces-and-battle-log.md))

| Hull | Role | Unlocks |
|------|------|---------|
| **Scout** | Scout: fast, strong sensors, fragile | Shipyard Mark I (milestone 7) |
| **Corvette** | Escort: cheap, quick, screens larger ships | Shipyard Mark I |
| **Frigate** | Line (light): the workhorse | Shipyard Mark I |
| **Troopship** | Support: carries squads for boarding and landings | Shipyard Mark I |
| **Tender** | Support: field repair and resupply | Shipyard Mark II |
| **Cruiser** | Line (heavy) | Shipyard Mark II |
| **Carrier** | Support: launches Drone Wings | Shipyard Mark III |
| **Capital Ship** | Line: flagship-class warship | Shipyard Mark III |

Before milestone 7, forces are the flagship, squads from the crew, and static defenses. Haulers stay unarmed.

### Ship designs
- **Rift munitions** (NT-5) displace targets forward in time at Charge 1–3 and partly ignore shields and armor; **Rift Dampers** (NT-6) blunt them; **EMP Charges** (NT-2) counter drones ([0102](../decisions/0102-the-nutrillium-ladder.md)).
- Each hull has module slots, a power budget and a mass budget. Modules: kinetic, beam and missile weapons, point defense, shields, armor, sensors, engines, hangar, troop bay, cargo, repair bay.
- Light counters: beams beat armor but weaken in nebulae; kinetics beat shields at close range; missiles strike from afar but point defense stops them.
- **A.R.I. Standard Designs** are the baseline; a player's **Ship Design** is a tradeable artifact. Stats are known (no hidden values); combat's puzzle stays hacking.

### Ground units and defenses
- **Squads:** Infantry, Recon, Engineers, Armor; **Drone Squads** later (no human casualties; weak to EMI; never surrender or adapt).
- **Equipment Kits** fit squads to conditions; without the right kit, a squad fights at a penalty.
- **Static defenses** (Mark I–III): turrets, shield generators, bunkers, orbital Defense Platforms, Minefields. They give the prepared-position bonus and don't change hold strength.

### Crew, upkeep and command
- Ships and squads are crewed by **workers**, who then aren't working elsewhere. Tactical trains them; survivors gain **veterancy**.
- **Upkeep:** NT-8, NT-9 for jumps, food, maintenance. Unpaid upkeep lowers **Force Readiness** and cohesion; nothing is disbanded or destroyed offline. Ships in **Reserve** cost little and take time to reactivate.
- **Command Capacity** (Tactical level and milestones) is a soft limit: fleets beyond it fight at reduced cohesion.
- Deaths shrink the population and cost a little Guard and Crew favor (one-tier rule); drones avoid it.
- **Captains** (from milestone 7) lead fleets and ground forces: a benefit and a drawback, like department heads. Without one, the Tactical head leads at a small penalty.

### Engagement
- Fleets move like other ships and are seen through Detection. A battle starts when hostile forces share a system and either side has orders or doctrine to engage.
- Fleet standing orders: patrol, escort a Route, blockade, hold position. A faster fleet can try to disengage before contact.
- Capture by surrender or a **boarding action** (a small ground battle from a Troopship). Captured ships join at low cohesion and bring their design. Capturing A.R.I. ships is a Defining Act.
- Enclave, A.R.I. and Feral forces use the same hulls, modules and stats with seeded variants.

## Orders and doctrine

| Space orders | Ground orders |
|---|---|
| Hold formation | Advance |
| Focus fire | Suppress |
| Flank | Flank |
| Screen / protect | Hold |
| Intercept | Breach |
| Disengage | Fall back |
| | Regroup |

- A target priority can name a subsystem.
- **Tactical commitment:** maneuvers can take a phase or more.
- Orders go per unit at small scale, per group at fleet scale.
- **Doctrine** sets posture (aggressive, balanced, defensive, evasive), retreat threshold, surrender policy, and answers to events. It fights while the Commander is offline; at large scale the Tactical head carries it out. NPC doctrine is deterministic rules, never an AI model.

## Information

Reports give **ranges and unknowns** ("3–5 ships, likely frigates, possible damage"). Telemetry, Science, scans and scouting narrow them. Reports are never false at launch; decoys and spoofing come later as technology.

## Battlefield conditions

- **Ground:** gravity, atmosphere density, temperature, electromagnetic interference, vegetation, underground spaces, toxic air.
- **Space:** nebulae, asteroid fields, stellar radiation.
- Conditions come from seeded body and system data. Natives fight better on home terrain. Equipment can counter conditions, and surveys reveal them in advance.

## Fairness

- Anyone can give orders mid-battle; offline sides fight by doctrine.
- Defenders get a **prepared-position bonus**; the 24–48 h war declaration delay lets them set doctrine; decision events are trade-offs, not big swings.
- **No PVP until founding plus a grace period** (about 7 real days, provisional). Attacking a much weaker civilization costs favor.

## Endings and aftermath

- **Surrender offers** are a conduct choice: accept, negotiate, or refuse.
- Captured ships: yes. Prisoners: a later layer.
- **Taking a holding** needs control of space, then a ground battle against its hold strength. The home world can't be taken.
- Injuries and deaths reduce department crew. Engineering repairs ships, faster at a holding. Plunder goes to the winner by raid, conquest or interception ([0072](../decisions/0072-plunder-and-raids.md)); conquered populations join the winner as an unhappy faction.
- The **battle report** is stored as the battle's story (template or writing layer).

## Departments

| Department | Role |
|------------|------|
| Tactical | Leads; doctrine and cohesion |
| Telemetry | Sensors and fog of war |
| Science | Weaknesses and conditions |
| Engineering | Damage control and repairs |
| Medical | Casualties |
| Communications | Surrender, ceasefire, command links |

## Combat character

| Who | Character |
|-----|-----------|
| Enclaves | From seeded traits: disciplined species hold together, individualistic ones fracture |
| A.R.I. | Highly disciplined; rarely accepts surrender; goes for Nutrillium first |
| Ferals | Never surrender; scatter by instinct |
| Commander's forces | Training plus favor with their own people; low favor makes them brittle |

## Hacking and puzzles

PVE only (derelicts, ruins, A.R.I. sites). Always optional, with a department-task route around each one. Seeded per instance, server-checked, no time limit. A successful hack is a battlefield event in the player's favor.

## Battlefield events (starting list)

- **Automatic:** storm or radiation flare, subsystem failure, commander falls, reinforcements arrive, ammunition runs short, reactor breach, lost comms, hidden hazard found, minefield triggered, drone wing destroyed.
- **Decision:** surrender offer, an opening, a chance to board, an ally calls for help, civilians in the line of fire, a ceasefire request, a rear guard for a retreat, capture or destroy a disabled enemy.

## The Battle Log

- Each phase produces a renderer-neutral **Battle Log** in a **Battle Space** (space: a plane with depth; ground: the body's regions and plots): unit tracks, an event stream (shots, hits, subsystem damage, cohesion breaks, retreats, surrenders, captures) and condition changes.
- It's regenerated deterministically from seed, starting state and orders; only orders and outcomes are stored.
- Each side sees only what its sensors saw.
- A 2D Canvas tactical view at launch; a three.js 3D viewer may follow through its own decision.

## Open (Q90)

Numbers only: formulas, module stats, costs and build times, upkeep, Command Capacity, veterancy, event odds, the grace period, and the milestone gap for "much weaker" (3+ for now).
