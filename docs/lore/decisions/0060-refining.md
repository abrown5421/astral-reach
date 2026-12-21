# 0060 — Refining Nutrillium (and other materials)

Status: Accepted, completed by [0102](0102-the-nutrillium-ladder.md)
Date: 2026-12-14
Area: Design + Lore
Resolves: Q40
Builds on: [0018](0018-nutrillium-ore-and-refining.md) (completes its refining details), [0038](0038-resources-and-materials.md)
Related: [0017](0017-travel-and-jump-drive.md), [0022](0022-stranding-recovery.md), [0055](0055-department-mechanics.md), [0056](0056-jump-drive-repair.md), [0059](0059-combat.md)

## Context

Refining Nutrillium shouldn't be as easy as "refine me some NT-9." The developer wanted it to be a real activity the player conducts: challenging, with more than one way to solve it, and repeatable once learned.

## Decision

### Refining is experimentation (40a, 40i)
- **Refinery settings:** the refinery has three settings: **Temperature**, **Field Strength** (electromagnetic) and **Gravity Gradient**, about **7 steps each** (R1). They come from the lore's "engineered electromagnetic and gravitational conditions."
- **Test batches:** the player picks settings and spends a little ore and time. The result is a **spectrum readout**: how much of each behavior (NT-1 to NT-9) came out. The player adjusts and tries again. A typical solve takes about 5–15 test batches.
- **The refining landscape:** a hidden, seeded landscape maps settings to output. Each behavior has **peaks**:
  - **NT-7 and NT-8 have broad peaks** (easy to hit).
  - **NT-9's peaks are narrow** (real work to find).
  - **Unstable behaviors sit near the edges**; wild settings raise the accident risk (40h).
- **Processes:** a good set of settings can be saved as a named, repeatable **Process**. After that, the player just runs it.
- **Variants:** each behavior has **several peaks**, and each is a different kind of Process: **high-yield** (less ore, slower), **fast** (quicker, more ore), **clean** (few byproducts), **dirty** (many byproducts, e.g. NT-9 that throws off NT-5). Different players can solve the same behavior differently.
- **NT-1 to NT-6 can be targeted on purpose** (40i), by exploring the dangerous edges. A stable NT-5 Process yields weapons material; probing NT-1 to NT-4 can unlock lore and story beats, and eventually hint at undiscovered behaviors (40k).

### Choices R1–R7
- **R1. Controls:** three settings of ~7 steps (343 combinations). A fourth setting, **Duration**, may be added later.
- **R2. The landscape is the same across a whole galaxy.** Processes can be shared and traded within it, and Enclaves that know NT-9 have their own Processes to teach or sell. Each galaxy differs, so outside wikis can't spoil it.
- **R3. Starting knowledge: A.R.I. Standard Protocols.** The vessel comes with decent Processes for NT-7 and NT-8 and a **crude, wasteful one for NT-9** (about **3×** the ore of a good Process, and slower). **Lore:** A.R.I. keeps the good refining knowledge to itself; refining well means discovering what A.R.I. didn't want its captains to know.
- **R4. Test batches:** about **2–5 kg of ore and 20–40 minutes** each.
- **R5. Department help:** higher Mining and Refining or Science levels **sharpen the readout** (e.g. "NT-9 trace detected, increase Field Strength"). Science can run an **analyze results** task that narrows the search. Nothing solves it for the player.
- **R6. Deposits:** for now, grade only changes how much ore is needed; any Process works on any ore. *Later:* ore signatures could shift the peaks slightly.
- **R7. Processes are knowledge**, stored per civilization and kept through succession. Trading them comes with trade (Q78).

### The non-puzzle route
The A.R.I. Standard Protocols always work, so refining never blocks progress. This keeps the stranding guarantee ([0022](0022-stranding-recovery.md)) and the rule that every puzzle has a route around it ([0059](0059-combat.md)).

### 40b: ore per kg (from a good Process, standard ore)

| Target | Ore per 1 kg |
|--------|--------------|
| NT-7 | about 5 kg |
| NT-8 | about 10 kg |
| NT-9 | about 40 kg |

The best variants beat these slightly; the A.R.I. NT-9 protocol is about 3× worse. One short jump (0.5 kg NT-9) takes about 20 kg of ore; repairing the containment chamber takes about 1 kg NT-9 (about 40 kg of ore).

### 40c: ore grade
Each deposit has a seeded grade: **residual, poor, standard, rich**. Grade scales the ore needed. **Residual** ore (the stranding safety net) is the worst, about 3× standard.

### 40d: byproducts
- Unstable byproducts (NT-1 to NT-6) must be **stored in containment or vented.** Storing them outside containment risks incidents.
- **Venting** is free and instant, and can be a standing order.
- Containment capacity comes from the vessel and from structures.
- NT-5 appears as a byproduct: a small early source of weapons material.

### 40e: the process
Refining is a **timed task** run by Mining and Refining. Batch size and speed scale with department level and facility. Higher behaviors take longer; NT-9 is slowest (a few hours per batch on the vessel).

### 40f: facilities
- **The vessel's onboard refinery:** small batches, slow; can refine NT-7, NT-8 and NT-9. It's where the player experiments and runs Processes actively.
- **Nutrillium refineries** (structures at holdings, after founding): bigger batches, faster, slightly better ratios, and they **run saved Processes passively.** Recipe in Q72.
- **Lore:** NT-9 needs engineered electromagnetic and gravitational conditions, which is why it's the slowest and most facility-dependent.

### 40g: no purity grades
NT is NT.

### 40h: accidents
A small chance of an **incident** when refining NT-9 or targeting unstable behaviors, higher at wild settings and lower with department level. An incident causes injuries or lost ore, never anything catastrophic.

### 40j: ordinary materials
The same pattern, simpler: a timed task, a ratio per material (set in the materials list, Q76), facility tiers, and the **Commander picks the branch** where a material has more than one product (silica → silicon or glass). No byproducts and no experimentation for ordinary materials.

### 40k: new behaviors
Discovering behaviors beyond NT-9 is a **story hook**, not a mechanic yet.

## Consequences
- The generator seeds one refining landscape per galaxy and a grade for every Nutrillium deposit, and must place enough ore in every arrival system for the crude NT-9 protocol to cover the guarantees.
- The refinery console (settings, spectrum readout, saved Processes) is a key UI screen.
- Containment capacity, the landscape's shape, accident odds and batch sizes are tuned in playtesting (Q91).
