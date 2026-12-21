# 0065 — The home world

Status: Accepted, amended by [0078](0078-puzzle-layers.md)
Date: 2026-12-15
Area: Design + Lore
Resolves: Q10
Builds on: [0011](0011-home-world-and-hold-strength.md), [0014](0014-founding-the-home-world.md), [0020](0020-early-founding.md), [0045](0045-ship-to-civilization.md)
Related: [0047](0047-starting-inventory.md), [0054](0054-exploring-a-system.md), [0059](0059-combat.md), [0061](0061-no-unwinnable-states.md), [0062](0062-no-win-audit-floors.md), [0063](0063-genetics.md)

## Context
Earlier decisions set the frame: the home world is founded once, never moved and never lost; its long-term potential is hidden; terraforming is a core path of progression; founding unlocks Farming, Logistics and the Home system stage. Q10 asked for the full design: what makes a world livable, what founding does, how the colony grows, what it produces, how terraforming works, and who else is nearby.

## Decision

### Part 1: What makes a world livable

**10a. Habitability.** Each factor is rated on its own: **gravity, temperature, atmosphere** (breathable, thin, toxic, none), **water, radiation, native life**. Together they set a world's **Habitability** tier. Orbital scans show most factors ([0054](0054-exploring-a-system.md)).

**10b. The tiers:**

| Tier | Living | Food | Growth |
|---|---|---|---|
| **Ideal** | Open air | Outdoor farms, full yield | Fast |
| **Habitable** | Open air, light gear | Outdoor farms | Normal |
| **Marginal** | Masks or suits outdoors | Reduced outdoor farms, plus greenhouses | Slower |
| **Harsh** | Sealed habitats only | Enclosed farms only | Slow; housing costs more |
| **Hostile** | No colony | n/a | Outposts only, later |

**10c. Which worlds can be the home world:** Harsh or better. The starting region's guaranteed candidate (shared-galaxy rule 9) is **Habitable or better**. Founding on a Harsh world in the arrival system is a legitimate gamble.

**10d. Hidden potential:** each factor has a hidden **terraforming ceiling**, how far it can ever be pushed. Detailed and ground surveys give vague hints; Science narrows the ceiling over time through research and terraforming attempts.

### Part 2: Founding

**10e. Regions:** each world has a seeded set of **regions** (about 6–12, by size), each with terrain, climate, deposits, native life and hazards. Ground surveys reveal them. The colony starts in one region and spreads. Regions are also the battlefields for ground combat ([0059](0059-combat.md)).

**10f. The act of founding:** a timed task (about 6–12 hours) in a surveyed region. The vessel lands its **colony modules** (prefab habitats, a landing pad, the first farm plots) carried since Earth. **Colony modules can't be lost, damaged or used up before founding**, so founding never fails for lack of materials (rule 11). The Commander names the home world. The vessel returns to orbit as the flagship.

**10g. Waking the colonists:** passengers wake in **waves** chosen by the Commander, limited by housing and food. Those still asleep keep using NT-7. Standing orders wake a wave only when food covers it ([0062](0062-no-win-audit-floors.md)). A solvability test checks that the first wave can always be fed on the guaranteed candidate. People left in cryo long after founding grow restless: a small, slow favor cost.

### Part 3: Growth

**10h. Population:** grows from woken passengers, rescued survivors and births. Births depend on spare food, housing, medical care and the colonists' favor. The birth rate is **tuned for the game**, well above real life. The vessel also carries an **embryo bank**, standard A.R.I. cargo, which Medical can grow from at a cost to speed growth. Milestones lean on holdings and development as well as population.

**10i. Age bands:** **children, workers, elders.** Only workers staff structures or train as crew. Children become workers after about 16 game years (16 real days).

**10j. Colonists' favor:** **colonists** are an internal faction (feeds Q63). Their favor follows food, housing, safety, health and how you rule, and drives growth and output.

### Part 4: What the home world does

**10k. The Capital:**
- **Seat of government:** departments run at full strength here and on the vessel; other holdings need governors.
- **Heavy industry first:** the first shipyard, large refinery and Genetics labs are built here.
- **Its own resources:** deposits and farms.
- **People:** the source of new crew and of successor candidates.
- **Logistics hub:** supply routes start here; hold strength is measured from it.

**10l. Attacks:** after the protected period, the home world can be **raided, never occupied or emptied by war.** Raids can damage structures and plunder stockpiles, but never below a **protected floor** of food, NT-7, medical supplies and the minimum Nutrillium. Defenders get the prepared-position bonus.

### Part 5: Terraforming

**10m. Projects per factor:** each project moves one factor one step toward its target, up to the hidden ceiling. Each step takes several real days to weeks and is costly. Led by Engineering and Science. Visible to all (shared-galaxy rule 2).

**10n. Three methods, no single right one:**
1. **Engineering:** atmosphere processors, orbital mirrors or shades, steering icy comets in for water. Reliable and expensive.
2. **Biological:** terraforming hybrids and engineered organisms from Genetics ([0063](0063-genetics.md)). Cheaper and slower; they can spread or mutate unexpectedly.
3. **Adapt the people:** gene therapy reduces the penalty of a harsh factor without changing the world.

**10o. Beyond the home world:** the same system works on any world; it's how expansion grows. Terraforming damages native biospheres, which can anger Enclaves; destroying a Pre-spacefaring Enclave's world this way counts as an **Atrocity**.

### Part 6: Neighbors

**10p. Inhabited worlds:** no founding on a spacefaring Enclave's world. A world with a Pre-spacefaring Enclave can be founded on: **coexist** (their regions are off-limits; build favor with them) or **displace** them (a conduct choice with heavy favor costs among Enclaves that learn of it; wiping them out is an Atrocity).

**10q. Other Commanders:** no home world in a system that holds another Commander's home world.

**10r. A.R.I.'s Colonial Charter:** at founding, A.R.I. recognizes the colony with a **Colonial Charter**: its first standing orders, including a **Nutrillium tithe**, a regular share of refined Nutrillium sent to A.R.I.
- **Paying** earns A.R.I. favor; **declining** slowly moves the Commander toward defection.
- **The tithe is reversible (developer's change).** Accepting it doesn't bind the Commander forever. They can **stop paying at any time, at a cost in A.R.I. favor**, and can choose to pay again later.
- The tithe never takes stocks below the floors ([0062](0062-no-win-audit-floors.md)), and favor caps per event still apply.

## Alternatives considered
- **Yes/no habitability, or a single hidden score:** too flat for terraforming to work factor by factor, or too opaque to plan around.
- **The whole world as one colony, or a full tile map:** the first gives ground combat and expansion nothing to work with; the second is far more than a browser strategy layer needs.
- **A realistic birth rate alone:** at one game year per real day, the population would barely move over months of play.
- **A binding tithe:** would lock a Commander's A.R.I. path at founding, against [0026](0026-ari-alignment-and-player-freedom.md) and rule 10.

## Consequences
- Generator: habitability factors and hidden ceilings for every world; seeded regions; the guaranteed candidate must be Habitable or better within 15 ly.
- Solvability tests: the first wave can always be fed on the guaranteed candidate; raids never go below the protected floor; the tithe never takes stocks below floors.
- Story spine: the passengers are the first colonists (the proposal is now decided).
- New mechanics doc: [home world](../mechanics/home-world.md).
- New terms: Habitability, Terraforming Ceiling, Region, Colony Modules, Wave, Embryo Bank, Age Bands, Colonists, Capital, Protected Floor, Colonial Charter, Nutrillium Tithe.
- Numbers (factor scales, tier thresholds, founding time, wave size, birth rates, embryo bank cost, terraforming step times and costs, raid limits, protected floor sizes, tithe rate and favor amounts, the restless-cryo cost) go to a new open question, Q95.
- Structures on the home world (housing, farms, greenhouses, enclosed farms, shipyards, refineries, labs) join Q72.
