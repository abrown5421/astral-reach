# 0073 — Regrowth

Status: Accepted
Date: 2026-12-15
Area: Design + Lore
Resolves: Q75
Related: [0005](0005-shared-galaxy-pve.md), [0022](0022-stranding-recovery.md), [0038](0038-resources-and-materials.md), [0056](0056-jump-drive-repair.md), [0061](0061-no-unwinnable-states.md), [0062](0062-no-win-audit-floors.md), [0067](0067-hands-on-play.md), [0069](0069-structures-and-colony-building.md)

## Context
[0038](0038-resources-and-materials.md) set that deposits deplete and regrow, rarer ones more slowly, and that better equipment should speed regrowth. Q75 asked for rates by rarity, how equipment helps, and how regrowth reads physically, especially for minerals.

## Decision

### 75a. What regrowth physically is

| Category | What regrowth really is |
|---|---|
| **Minerals and metals** | A deposit is far bigger than what can be reached. Mining exhausts the **accessible face**; over time new seams are exposed, cracks open, deeper ground becomes workable. The face is renewed; rock doesn't grow back. |
| **Volatiles and gases** | Real replenishment: outgassing, comet impacts, gas giant churn, ice re-forming. The fastest category. |
| **Biological** | Real growth. The fewer left, the slower the recovery (75c). |
| **Invented materials** | Each follows its own physics: **Lumenite** recharges under starlight; **Zephyrium** forms in storms (fast); **Hadalite** and **Nullstone** form under extreme conditions (very slow); **Relic Alloy** never returns. |
| **Nutrillium ore** | Regrows, and **nobody knows why.** A lore hook for the A.R.I. story (Q11), alongside why biology can produce it. |

### 75b. Renewable, not finite
Deposits are a **renewable flow, limited by rate.** Galaxies are permanent; permanent exhaustion would slowly strip a shared galaxy bare and punish late joiners. **Relic Alloy** is the one truly finite material. Very Rare deposits regrow slowly rather than running out.

### 75c. Extraction policy
- A deposit regrows **fastest when partly full** and **slowest when stripped bare**. Living resources harvested too hard collapse and take a long time to recover.
- Each extractor has an **extraction policy**, **sustainable** or **strip**, with a projection of output against recovery. Strip-mining pays now and costs later.

### 75d. Rates by rarity (provisional)

| Rarity | Full regrowth |
|---|---|
| Common | ~1–2 real days |
| Uncommon | ~3–5 days |
| Rare | ~1–2 weeks |
| Very Rare | ~3–6 weeks |
| Relic Alloy | Never |

Category adjusts these: volatiles faster, minerals slower.

### 75e. Equipment
- Higher-Mark extractors raise both **yield and regrowth**.
- The **Deep Core Mine** raises a deposit's cap by reaching deeper.
- For living resources, the upgrade is **cultivation**: ranching, managed growth and Genetics.

### 75f. Hands-on layer
No new puzzle type ([0067](0067-hands-on-play.md)). **Re-surveying a depleted mineral deposit finds new seams** and restores its accessible face faster, through the surveying puzzle (Q98). The extraction policy projection is the readout.

### 75g. Shared deposits
An unowned deposit is **one shared stock**: Commanders mining it all draw it down, and depletion is public (shared-galaxy rule 2). Inside someone's territory, the existing consequences apply.

### 75h. Regrowth floors (rule 11)
These deposits always regrow to a guaranteed minimum, like residual Nutrillium ([0062](0062-no-win-audit-floors.md)):
- the materials the arrival system guarantees for the jump drive repair ([0056](0056-jump-drive-repair.md));
- the basic materials every starting region guarantees ([0038](0038-resources-and-materials.md)).

No start can be mined into a dead end, even by another Commander.

## Alternatives considered
- **Finite deposits everywhere:** strips a permanent galaxy over time and punishes late joiners.
- **Flat regrowth regardless of depletion:** no reason to harvest sustainably.
- **Finite Very Rare deposits:** more precious, but permanent loss in a shared galaxy; slow regrowth keeps them scarce instead.

## Consequences
- Generator and sim: each deposit stores depletion; regrowth follows a curve by category and rarity, computed lazily.
- Solvability tests: guaranteed deposits always regrow to their floors, even after another Commander strips them.
- New terms: Accessible Face, Extraction Policy, Sustainable / Strip, Cultivation, Regrowth Floor.
- Numbers (rates, curve shapes, the policy trade-off, equipment bonuses, floor sizes) go to Q103.
