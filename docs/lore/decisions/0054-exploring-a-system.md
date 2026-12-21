# 0054 — Exploring a system, and what limits the vessel

Status: Accepted, amended by [0078](0078-puzzle-layers.md), completed by [0100](0100-surveying-details.md)
Date: 2026-12-12
Area: Design
Resolves: Q8, Q9

## Q9: what limits the vessel
Closed with what's already decided:
- **NT-8 and NT-9:** travel ([travel](../mechanics/travel.md)).
- **Food:** the awake crew, and passengers once woken ([0047](0047-starting-inventory.md)).
- **NT-7:** keeping passengers in cryo ([0049](0049-nt7-clock-and-offline-safeguard.md)).
- **Crew:** 90 people, which limits what departments can do (Q46).
- **Cargo capacity:** raised by milestones ([0038](0038-resources-and-materials.md)).
- **Hull condition:** combat can damage or disable the vessel, never destroy it ([0050](0050-losing-the-vessel.md)).
- **Time:** every action runs on a real-time timer.

## Q8: exploring a system

### 8a: what's known on arrival
The **star and the large planets.** Moons, belts, and small bodies must be found by scanning.

### 8b–8d: three survey levels

| Level | Reveals | Needs | Time (real) |
|-------|---------|-------|-------------|
| **1. Orbital scan** | Type, gravity, temperature, atmosphere | Any point in the system (Telemetry and Science) | ~1–2 hours |
| **2. Detailed survey** | Deposits, signs of life, hazards | Traveling to the body (NT-8) | ~4–6 hours |
| **3. Ground survey** | Exact deposits, species, landing sites | Landing (risk of injury and disease exposure) | ~8–12 hours |

Bigger bodies take longer. Deeper knowledge costs more fuel, time, and risk.

### 8e: survey data is private
Survey results belong to the Commander who made them. They can be **shared or traded** (star charts and survey data are tradeable).

### 8f: naming
The first Commander to survey a body may **name it**. Names are filtered and visible to everyone.

### 8g: accuracy grows two ways (developer's version)
1. **Survey level:** deeper surveys give clearer results for more cost.
2. **Survey capability:** a Commander's surveying improves as they progress through milestones, so the same survey level yields truer results later in the game.

Results are **estimates with a range** (e.g. "iron, roughly 2,000–6,000 t"); both factors narrow the range.

### 8h: events during surveys
Surveys can turn up seeded finds: anomalies, salvage, signs of the derelict, or Ferals that attack a landing party.

### Designations, native names, and re-surveying (accepted)
- **Designations:** every star and body has a **catalog designation** from the seed before anyone names it, in the style of real astronomy: a star like **ARC-4471**, its planets **ARC-4471 b, c, d** (in order from the star), and moons **ARC-4471 b-I, b-II**. A.R.I.'s catalog; always shown alongside any name.
- **Enclave names come first:** a body inhabited or held by an Enclave **already has a native name.** Commanders can't rename it. Until first contact, it shows its designation; after contact, Communications learns the native name. Native names are **seeded facts written by the writing layer** ([0035](0035-ai-characterization.md)), with a template name generator as the fallback.
- **Re-surveying:** surveying a body again with better capability narrows old estimates.

## Consequences
- Survey capability is a progression track tied to milestones (Q49) and to department growth (Q46).
- The home world deserves its own design pass (Q10).
