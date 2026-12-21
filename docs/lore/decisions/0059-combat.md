# 0059 — Combat

Status: Accepted, completed by [0089](0089-forces-and-battle-log.md)
Date: 2026-12-14
Area: Design + Technical
Resolves: Q88
Builds on: [0005](0005-shared-galaxy-pve.md), [0009](0009-galaxy-lifecycle-and-encounters.md), [0011](0011-home-world-and-hold-strength.md), [0045](0045-ship-to-civilization.md), [0050](0050-losing-the-vessel.md), [0055](0055-department-mechanics.md), [0057](0057-the-arrival-derelict.md)
Related: [0027](0027-ari-presence-and-defection.md), [0029](0029-favor-system.md), [0032](0032-life-layers-and-enclaves.md), [0035](0035-ai-characterization.md), [0054](0054-exploring-a-system.md)

## Context

Combat must work asynchronously, be resolved by the rules rather than live control, apply equally to Enclaves, A.R.I., Ferals and Commanders, cost almost nothing to host, and never end a player's game. The design combines a brainstorm the developer brought in (cohesion, orders, environment, battlefield events) with the existing architecture.

## Decision

### 88a: pillars
1. **Cohesion over health.** Winning means breaking the enemy's ability or will to fight, not necessarily destroying it.
2. **Orders over micromanagement.** The player commands; they don't pilot or aim.
3. **Environment over raw statistics.** Terrain, atmosphere, gravity, technology and preparation shape the fight.
4. **Emergent events over scripted encounters.** Battles create situations from the interaction of their systems. Every battle should produce a story, not just a winner.

**One engine, two presentations:** space and ground combat share the same model.

| Shared concept | Space | Ground |
|---|---|---|
| **Integrity** | Hull | Personnel and equipment |
| **Cohesion** | Fleet coordination | Squad morale and command |
| **Pressure** | Being outmaneuvered, under fire | Suppression |
| **Position** | Range, formation | Cover, terrain |
| **Disruption** | Subsystem failures | Communications or command failures |
| **Leaving the fight** | Disengage | Withdraw |

### 88b: three dimensions, and breaking
- Every combatant has **Integrity** (can it survive), **Cohesion** (can it act together) and **Pressure** (how much tactical stress it's under).
- Fire, flanking, suppression, lost commanders, lost communications and sensor damage raise pressure, and pressure wears down cohesion.
- When cohesion collapses, a unit **retreats, surrenders, scatters, is incapacitated, or fights on**, depending on its doctrine and character. Morale is part of cohesion, not a separate stat.

### 88c: phases
- A battle resolves in **phases**. Each phase is a lazy timer: the sim plays it out deterministically with the seeded RNG, generates **events**, and writes a **battle report**. New orders can be given before the next phase.
- *(Provisional)* A skirmish is about **3–5 phases of 5–10 minutes**; a major battle about **4–8 phases of 15–30 minutes**.
- No server loop or per-frame simulation. A battle can be reconstructed from its seed, starting state and orders.

### 88d: forces
- **Ships:** Integrity, Cohesion, Firepower, Speed, Sensors, plus a role (line, escort, support, scout).
- **Ground squads:** Personnel, Equipment, Training, Cohesion, Doctrine. How well a squad handles the environment comes from its equipment.
- **Static defenses** on holdings, stations and derelicts.

### 88e: ship subsystems
- **Engines, Weapons, Sensors, Comms, Shields, Life Support**, each can be damaged on its own.
- **Disabled ships can be captured or salvaged.**
- The flagship can be disabled but never destroyed ([0050](0050-losing-the-vessel.md)).

### 88f: orders
- **Ship orders:** hold formation, focus fire, flank, screen/protect, intercept, disengage; plus a target priority, which can name a subsystem.
- **Ground orders:** Advance, Suppress, Flank, Hold, Breach, Fall back, Regroup.
- **Tactical commitment:** a maneuver may take a phase or more to carry out; orders aren't instant.
- Orders go **per unit** at small scale and **per group** at fleet scale.

### 88g: doctrine
- **Doctrine** is combat standing orders, set ahead of time: posture (aggressive, balanced, defensive, evasive), retreat threshold, whether to accept surrender, and how to answer each kind of event.
- Doctrine fights when the Commander is offline. At large scale, the Tactical department head carries it out (the shift from tasks to policies, [0045](0045-ship-to-civilization.md)).
- NPCs fight by doctrine too: **deterministic rules, never an AI model** (CLAUDE.md rule 12).

### 88h: fog of war
- Reports show **ranges and unknowns** ("3–5 ships, likely frigates, possible damage"). Telemetry, Science, scans and scouting narrow them.
- Reports are uncertain but never false at launch. **Decoys and spoofing** come later as technology.

### 88i: battlefield conditions
- **Ground:** gravity, atmosphere density, temperature, electromagnetic interference, vegetation, underground spaces, toxic air. **Space:** nebulae, asteroid fields, stellar radiation.
- Conditions come from the **seeded body and system data**, with real physics.
- **Natives fight better on their own terrain.**
- Equipment recipes counter specific conditions. Surveys reveal conditions ahead of time, so preparation pays.

### 88j: battlefield events
- Generated by the sim from the battle's conditions and state.
- **Automatic events:** a storm hits, a subsystem fails, a commander falls.
- **Decision events:** an enemy offers surrender, an opening appears. If the Commander is offline when the decision window closes, **doctrine answers.**

### 88k: online vs. offline fairness
- **Mid-battle input is open to every side**; an offline side fights by doctrine. One system for everyone (shared-galaxy rule 7).
- Offsets:
  - **Defenders get a prepared-position bonus.**
  - The **24–48 h war declaration delay** gives defenders time to set doctrine.
  - **Decision events are trade-offs, not big swings**: being online helps but doesn't decide a battle.

### 88l: ending a battle
- **Surrender offers are a conduct choice:** accept, negotiate terms, or refuse and keep fighting. This feeds the decision arc and favor.
- **Captured ships:** yes. **Prisoners:** a later layer.
- **Taking a holding** needs control of space, then a ground battle against its hold strength ([0011](0011-home-world-and-hold-strength.md)).

### 88m: afterward
- Injuries and deaths reduce department crew; Medical treats the wounded.
- Engineering repairs ships with materials and time, faster at a holding.
- Plunder goes to the winner (Q74). Favor effects follow.
- A **battle report** is stored: the story of the battle, written by template or the writing layer ([0035](0035-ai-characterization.md)).

### 88n: departments

| Department | Role in combat |
|------------|----------------|
| Tactical | Leads; doctrine and cohesion |
| Telemetry | Sensors and fog of war |
| Science | Enemy weaknesses and battlefield conditions |
| Engineering | Damage control and repairs |
| Medical | Casualties |
| Communications | Surrender, ceasefire, command links |

### 88o: combat character
- **Enclaves:** cohesion and doctrine come from their seeded traits. A disciplined species holds together; an individualistic one fractures.
- **A.R.I.:** highly disciplined, **rarely accepts surrender**, and goes for Nutrillium first.
- **Ferals:** never surrender; they scatter by instinct.
- **The Commander's forces:** cohesion comes from training plus **favor with their own people**. Low favor makes forces brittle.

### 88p: hacking and puzzles
- **PVE only** (derelicts, ruins, A.R.I. sites).
- **Always optional**, with a department-task route around every puzzle.
- **Seeded per instance**, so solutions can't be copied.
- Submitted as a command and checked by the server, with **no time limit**.
- A successful hack is a **battlefield event in the player's favor**: a subsystem goes down, bulkheads open, drones lose cohesion.

### 88q: scale
The same engine runs a skirmish and a fleet battle. Large battles group units so the sim stays cheap.

### 88r: protecting newer players
- **No PVP until founding plus a grace period** of about 7 real days *(provisional)*.
- **Attacking a much weaker civilization costs favor.**
- The war declaration delay stays.

### The derelict under this model (settles 0057's provisional defenses)
- **Outer defenses:** a space engagement, flagship vs. turrets.
- **Inner security:** squads board.
- **Hacking:** the optional puzzle path through either.
- **Preparation** (scans, the A.R.I. handshake, cutting power) lowers the defenders' cohesion or reveals conditions.

Ferals that attack a landing party are a small ground battle under the same rules.

## Consequences
- `packages/sim` gets a battle engine: phase resolution as timers, seeded and replayable; battle state and reports are stored as changes.
- Every NPC type needs a doctrine and combat character derived from its seeded traits.
- Equipment that counters conditions belongs in the recipe list (Q72).
- Still open (Q90): the formulas and numbers, unit and ship types, how forces are built and crewed, the event list, the grace period, and what "much weaker" means. (Types, crewing, upkeep and the event list are decided in [0089](0089-forces-and-battle-log.md); numbers stay in Q90.)
