# 0056 — Jump drive repair details

Status: Accepted, completed by [0088](0088-repair-pool.md)
Date: 2026-12-12
Area: Design
Resolves: Q38
Builds on: [0021](0021-opening-arc.md) (locks its staged-repair direction), [0017](0017-travel-and-jump-drive.md)
Related: [0047](0047-starting-inventory.md), [0048](0048-food-guarantee.md), [0049](0049-nt7-clock-and-offline-safeguard.md), [0055](0055-department-mechanics.md)

## Decision

### 38a: the core parts

| Part | What fixing it takes | Departments | Teaches |
|------|----------------------|-------------|---------|
| **Containment chamber** | Refined NT-9 | Mining and Refining, Engineering | Nutrillium, refining |
| **Navigation calibration** | Orbital scans (survey level 1) of every major body | Telemetry, Science | Surveying, star charts |
| **Structural frame** | Steel and aluminum: mine ore, refine, build | Mining and Refining, Engineering | Materials and the raw → refined → component chain |
| **Power coupling** | Copper and silicon components plus an Engineering project | Engineering | Recipes, timers |

### 38b: variation per start
- A **pool of about 7 possible damaged parts**; the seed picks **4** for each start.
- The **containment chamber and navigation calibration are always damaged**; the seed picks the other two from the pool, plus how badly each part is damaged.
- **Total repair effort is the same for every start**, keeping starts fair within a galaxy (as with the starting kit, [0047](0047-starting-inventory.md)).

### 38c: order
Mostly **in parallel** across departments, with a few logical dependencies (e.g. the frame before the power coupling).

### 38d: the containment chamber and starting NT-9
The chamber can be filled with **starting NT-9** (faster repair, fewer jumps afterward) or with **freshly refined NT-9** from local ore (slower; keeps jump fuel; teaches refining).

### 38e: arc length
- About **3–5 real days** for a typical player; about **2** with the derelict shortcut.
- This confirms the food minimum (8 game years covers it with margin, [0048](0048-food-guarantee.md)) and the NT-7 range (6–10 game years, so passengers start waking around founding, [0049](0049-nt7-clock-and-offline-safeguard.md)).

### 38f: stages and jump range (staged repair is now locked)

| Stage | Max jump | Reached by |
|-------|----------|------------|
| 1 (first repair) | 15 ly | The opening arc |
| 2 | 50 ly | Engineering level + milestone + materials |
| 3 | 250 ly | Same, with rarer materials |
| 4 | 1,000 ly | Same, with invented materials (e.g. Zephyrium, Hadalite) |

### 38g: no partial jumps
**Every damaged part must be fixed before the first jump.** Risky jumps may come later as a stage-upgrade feature.

### 38h: the derelict
Salvage replaces **1–2 of the damaged parts** (usually the hardest), plus some loot. It saves time; it doesn't skip the arc. Its defenses are Q43.

### 38i: somewhere to go
- At least **one system within 15 ly** of every arrival system.
- The starting region's guaranteed **habitable home world candidate** (shared-galaxy rule 9) is **within stage-1 range.**

### 38j: story beats
Each repaired part unlocks a piece of story (A.R.I. logs, ship records about Nutrillium and the journey), written by the writing layer with template fallback.

## Consequences
- The generator must: pick 4 damaged parts and severities with equal total effort; guarantee a reachable system and a habitable candidate within 15 ly; place the ore and materials each repair needs in the arrival system.
- The other ~3 parts in the pool are still to be designed. (Designed in [0088](0088-repair-pool.md): Coolant Loop, Radiation Shielding, Drive Control Core.)
- Numbers are tuned in playtesting.
