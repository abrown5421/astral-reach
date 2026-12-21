# 0088 — The rest of the repair pool

Status: Accepted
Date: 2026-12-21
Area: Design
Resolves: Q87
Completes: [0056](0056-jump-drive-repair.md) (the ~3 parts left to design)
Related: [0021](0021-opening-arc.md), [0035](0035-ai-characterization.md), [0041](0041-disease-and-medicine.md), [0054](0054-exploring-a-system.md), [0055](0055-department-mechanics.md), [0057](0057-the-arrival-derelict.md), [0059](0059-combat.md), [0060](0060-refining.md), [0061](0061-no-unwinnable-states.md), [0067](0067-hands-on-play.md), [0074](0074-master-material-list.md), [0078](0078-puzzle-layers.md)

## Context
[0056](0056-jump-drive-repair.md) set a pool of about 7 damaged parts, of which the seed picks 4 per start, with equal total effort. It designed four: the containment chamber and navigation calibration (always damaged), the structural frame and the power coupling. Q87 asked for the rest: what each needs, which departments, and what each teaches. Every repair should have an A.R.I. baseline and a hands-on path ([0067](0067-hands-on-play.md)).

## Decision

### 87a. The three new parts

| Part | What fixing it takes | Departments | Teaches |
|------|----------------------|-------------|---------|
| **Coolant Loop** | Harvest water ice from an icy moon, ring or comet and refine it into coolant. Ammonia, if present, makes a better blend that finishes faster. | Mining and Refining, Engineering | Volatiles; in-system travel (spending NT-8 to reach outer bodies) |
| **Radiation Shielding** | Rebuild the shield around the drive bay while crews work in radiation. Choose the shield material (lead from galena: best; water ice: good but heavy; sintered regolith: always available, slowest) and the work pace. | Engineering, Medical, Admin | Crew risk, injuries and Medpacs, crew rotations, speed versus safety |
| **Drive Control Core** | Corrupted drive firmware: restore it from the ship's sealed A.R.I. backup, or rebuild it from the archives. | Communications, Science | A.R.I. systems, data recovery, the hacking puzzle before the derelict |

Every department active at the start now has a role in the opening; Tactical and Hunting have theirs through the derelict and food.

### 87b. Pool math
- The pool is exactly **7 parts**.
- The containment chamber and navigation calibration are always damaged. The seed picks **2 of the other 5**: structural frame, power coupling, Coolant Loop, Radiation Shielding, Drive Control Core.
- Severities balance total effort across starts, as in [0056](0056-jump-drive-repair.md).

### 87c. Baselines and hands-on paths
- **Coolant Loop.** Baseline: the standard survey finds ice; the A.R.I. Standard Protocol refines it. Puzzle: scan-point triangulation on the volatiles band ([0078](0078-puzzle-layers.md)) finds a richer, closer deposit, cutting travel and mining time.
- **Radiation Shielding.** Baseline: **A.R.I. Standard Shifts**, slow and low exposure, with no injuries. Hands-on: choose the material, set a faster pace, or plan rotations with Admin (more crew in short rotations is faster without raising anyone's dose). Each shift's readout shows dose and how close each crew is to injury. This is a risk-planning task rather than a separate puzzle kind.
  - **Injuries only, never deaths.** While the Commander is offline, work falls back to standard shifts.
- **Drive Control Core.** Baseline: the **A.R.I. Standard Restore**, a long Communications task to unseal and verify the backup. Puzzle: rebuild the firmware by hand with the hacking puzzle of [0059](0059-combat.md) (seeded per ship, server-checked, no time limit); much faster, and it teaches the system later used on the derelict. The derelict's own core can also supply a working copy.

### 87d. Generator guarantees
- Every arrival system holds **reachable water ice** (Common, so this rarely changes a system).
- **Regolith**, the shielding fallback, is always available.
- Galena and ammonia are seeded normally: bonuses, never required.
- These join the solvability tests ([0061](0061-no-unwinnable-states.md)).

### 87e. Order
Repairs stay mostly parallel, with these dependencies:
- The Coolant Loop before the containment chamber is filled (a filled chamber needs cooling).
- Navigation calibration before the Drive Control Core is verified (the firmware needs fresh star data).
- The structural frame before the power coupling (existing).

A dependency applies only when both parts are damaged in that start.

### 87f. Story beats
Written by the writing layer from seeded facts, with template fallback ([0035](0035-ai-characterization.md)):
- **Coolant Loop:** engineering logs of the drive overheating on the final jump, the first hint of what went wrong.
- **Radiation Shielding:** medical records of radiation sickness among the crew during the exodus.
- **Drive Control Core:** the restored firmware shows A.R.I. built in **asset tracking and a lockdown authority** over the ship. It foreshadows the derelict's reveal ([0057](0057-the-arrival-derelict.md)) before the player can understand it.

### 87g. The derelict
Unchanged: salvage replaces 1–2 damaged parts, usually the hardest. For the Drive Control Core, the derelict supplies a working firmware copy rather than a physical part.

## Alternatives considered
- **More parts for a bigger pool:** more variety, but harder to balance equal effort and more to build.
- **A new puzzle kind for the shielding:** design rule 12 asks for one puzzle kind per system; a risk-planning task teaches crew safety without inventing another.
- **Deaths from radiation:** too harsh for a teaching repair in the opening arc.

## Consequences
- The opening arc's parts are complete, and the generator can pick from a fixed pool of 7.
- Generator: water ice guaranteed in every arrival system; severity weights for all 7 parts.
- UI: a dose readout for shielding shifts; the hacking puzzle appears in the opening for starts with a damaged control core.
- New numbers question **Q114**: severity weights, ice and coolant amounts, dose and injury thresholds, restore time, the firmware puzzle's size.
