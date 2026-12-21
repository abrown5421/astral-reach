# 0074 — The master material list

Status: Accepted
Date: 2026-12-16
Area: Design + World
Resolves: Q76
Related: [0038](0038-resources-and-materials.md), [0043](0043-material-list-size.md), [0044](0044-material-list-additions.md), [0056](0056-jump-drive-repair.md), [0060](0060-refining.md), [0061](0061-no-unwinnable-states.md), [0067](0067-hands-on-play.md), [0069](0069-structures-and-colony-building.md), [0073](0073-regrowth.md)

## Context
[0043](0043-material-list-size.md) and [0044](0044-material-list-additions.md) fixed the list at 43 raw materials (35 real, 8 invented) plus Nutrillium. A draft in [materials](../world/materials.md) was written before the colony, logistics and regrowth decisions. Q76 asked for a review of names, entries, rarity, where each is found and processing paths, against everything decided since.

## Decision

The draft list is accepted as canon, with these changes. Its 43 entries and all 8 invented names (Lumenite, Hadalite, Nullstone, Phase Ice, Zephyrium, Ferasilk, Solace Lichen, Relic Alloy) stay as they are.

### 76a. Treatments never depend on a rare material
Antivirals, Antibacterials and Antifungals have an **A.R.I. standard recipe** that uses medical extracts from common **Plant Biomass or Fauna Harvest**: weaker or costlier, but always available. **Solace Lichen** makes the better version. This follows the baseline-plus-better pattern ([0067](0067-hands-on-play.md)) and rule 11 ([0061](0061-no-unwinnable-states.md)).

### 76b. Construction materials come from Regolith and Basalt
No new material. **Regolith refines into sintered bricks and regocrete** (concrete made from regolith); **Basalt** gives building stone and basalt fiber. The list stays at 43.

### 76c. Potash from Halite
Halite deposits also yield **potash**. Fertilizer is **Phosphate Rock + Ammonia + potash**.

### 76d. Uranium is Uncommon
Uranium Ore moves from Rare to **Uncommon**, so fission is a realistic early power choice beside solar, wind and geothermal.

### 76e. Phase Ice cools machinery
Phase Ice is a superior coolant for **machinery** (superconductors, reactors). Cryostasis stays NT-7's job.

### 76f. The repair materials are guaranteed where they're needed
Bauxite and Copper Ore are Uncommon in general, but **every arrival system has Bauxite and Copper Ore deposits** (aluminum for the structural frame, copper for the power coupling; [0056](0056-jump-drive-repair.md)), covered by regrowth floors ([0073](0073-regrowth.md)).

### 76g. The doc reflects later decisions
- Nutrillium ore grades and refining ([0060](0060-refining.md)).
- Regrowth by category; Relic Alloy is the only finite material ([0073](0073-regrowth.md)).
- Lumenite Cells as a power source, Zephyrium and Hadalite for jump stage 4, fusion from Helium-3 ([0066](0066-milestones.md), [0069](0069-structures-and-colony-building.md)).
- **Ferasilk can be cultivated** (ranching Ferals or through Genetics) instead of only harvested from the wild.

## Alternatives considered
- **Add Limestone and Potash as raw materials:** more realistic, but breaks the fixed count of 43; Regolith, Basalt and Halite cover the same needs.
- **Keep Solace Lichen as the only treatment ingredient:** a Rare material would gate curing outbreaks, against rule 11.
- **Keep Uranium Rare:** fission would be a trap option at Landfall.

## Consequences
- [materials](../world/materials.md) is Canon; numbers (yields, rarity weights, recipes) stay provisional under Q99 and Q103.
- [medicine](../mechanics/medicine.md) notes the standard and better treatment recipes.
- Generator: arrival systems always place Bauxite and Copper Ore deposits; solvability tests check it.
- New terms: Regocrete.
