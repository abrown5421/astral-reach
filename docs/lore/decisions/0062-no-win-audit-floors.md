# 0062 — No-win audit: floors and ways out

Status: Accepted
Date: 2026-12-14
Area: Design + Technical
Resolves: Q92
Builds on: [0061](0061-no-unwinnable-states.md)
Amends: [0022](0022-stranding-recovery.md), [0029](0029-favor-system.md), [0042](0042-medical-numbers.md), [0047](0047-starting-inventory.md), [0049](0049-nt7-clock-and-offline-safeguard.md), [0050](0050-losing-the-vessel.md), [0055](0055-department-mechanics.md)
Related: [0048](0048-food-guarantee.md), [0057](0057-the-arrival-derelict.md), [0058](0058-derelict-choice-consequences.md), [0060](0060-refining.md)

## Context

An audit of existing systems under the no-unwinnable-states rule ([0061](0061-no-unwinnable-states.md)) found seven places where systems could combine into a trap. Each gets a floor or a way out, kept slow or costly so the challenge stays.

## Decision

### 92a: departments never stop
At zero crew, a department's head (or a stand-in) still runs **one task slot at minimum speed**. If the head dies, a replacement steps up ([0055](0055-department-mechanics.md)). Woken passengers can still be trained as crew.

### 92b: emergency repair
- A disabled vessel can always run an **emergency repair**: an Engineering task using **no materials, only time** (about 6–12 h). It restores minimal function: moving within the system, refining, surveying, mining.
- A full repair still needs materials.
- Being disabled in battle means retreat; the derelict's defenses don't pursue.

### 92c: conventional thrusters
The vessel can always **crawl to any body in its system without NT-8**, very slowly (about 1–3 real days across the system). NT-8 buys speed, not access.

### 92d: residual ore regrows to its floor
- **Residual ore regrows back to the guaranteed minimum** over about 1–2 real days.
- The generator sizes the guarantee for the worst case: residual-grade ore through the crude A.R.I. NT-9 protocol (about 9× a good Process), roughly **180 kg of ore for one 0.5 kg jump**.

### 92e: food
1. **The food guarantee includes the derelict survivors** (their number is fixed for every start), so waking them can't by itself break it.
2. **Standing orders never wake passengers when food can't cover them.** Waking into starvation always takes a deliberate choice.
3. A **rationing policy** stretches food at a cost in favor and output; it's always available.
4. **Woken passengers can be returned to cryo** if NT-7 is available.

### 92f: disease while offline
- **While the player is offline, an outbreak can't rise above Serious** until they've logged in and had a chance to respond (same principle as the starvation safeguard, [0049](0049-nt7-clock-and-offline-safeguard.md)).
- **Standing medical orders also craft Medpacs** from common materials when stock runs out.

### 92g: favor spirals
- **No single event lowers favor with your own people by more than one tier.**
- **Collapse needs a warning period of at least about 2 real days**, during which recovery actions are clearly offered.
- Exact numbers go to Q56 and Q57.

### 92h: solvability tests
Each floor becomes a solvability test in `packages/sim`. The tests set up stacked worst cases (zero crew, a disabled ship, no NT-8, residual ore only, an outbreak while offline, all at once) and assert that a path still exists to the next jump and to founding.

## Consequences
- New terms: Emergency Repair, Conventional Thrusters, Rationing.
- The generator's guarantee sizing for residual ore and food changes as above.
- Future audits add to this list as new systems are designed.
