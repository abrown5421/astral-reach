# 0072 — Plunder, raids and wealth-driven attacks

Status: Accepted
Date: 2026-12-15
Area: Design
Resolves: Q74
Amends: [0038](0038-resources-and-materials.md) (67j: the home world's stockpiles are protected by a floor, not "safe")
Related: [0005](0005-shared-galaxy-pve.md), [0009](0009-galaxy-lifecycle-and-encounters.md), [0011](0011-home-world-and-hold-strength.md), [0029](0029-favor-system.md), [0034](0034-opinions-of-commanders.md), [0059](0059-combat.md), [0061](0061-no-unwinnable-states.md), [0064](0064-nutrillium-hybrids.md), [0065](0065-the-home-world.md), [0066](0066-milestones.md), [0068](0068-logistics.md), [0069](0069-structures-and-colony-building.md), [0071](0071-missions-and-contracts.md)

## Context
[0038](0038-resources-and-materials.md) made plunder a source of materials and said wealth attracts attacks, leaving the rules to Q74, with protections for newer Commanders (shared-galaxy rule 5). Combat ([0059](0059-combat.md)), the home world ([0065](0065-the-home-world.md)), milestones ([0066](0066-milestones.md)) and logistics ([0068](0068-logistics.md)) have since set the frame.

## Decision

### 74l. The home world
**The home world can be raided, but never below its protected floor, never occupied, never emptied** ([0065](0065-the-home-world.md)). This replaces 0038's "the home world's stockpiles are safe."

### 74a. Three kinds of hostile action
- **Raid:** hit and run. Takes a share of a site's stockpile and damages structures. No territory changes hands.
- **Conquest:** takes a holding and what's in it.
- **Interception:** hits cargo in transit.

### 74b. Raids
- A raid takes a **share of the site's stockpile**, scaled by how decisive the win was and by hold strength: frontier sites lose more, sites near home less.
- **Raiders must haul it away:** the take is capped by their **cargo capacity**.
- **Bunkers and depot vaults** shelter part of each site's stockpile from raids.

### 74c. Conquest
- The winner gets the holding, **most** of its stockpile (some is destroyed in the fighting), and its damaged structures.
- **The population joins the conqueror's civilization** as an unhappy internal faction with low favor. Exterminating them is an **Atrocity**.
- **The defender can evacuate people** during the declaration delay, given the transport.

### 74d. No raid farming
- A **cooldown** (about 2–3 real days) before the same attacker can raid the same site again.
- **Diminishing returns** on repeat raids against one civilization.

### 74e. Protecting newer and weaker Commanders (rule 5)
On top of the favor cost for attacking a much weaker civilization, **plunder shrinks steeply with the milestone gap**: halved at 3+ milestones, near zero at 5+. Bullying is costly and unprofitable.

### 74f. Offline safety (rule 11)
- A **daily cap on losses** while the Commander is offline, as a share of the civilization's total stockpile. Structure damage counts toward it (74k).
- Doctrine and standing orders defend.

### 74g. Wealth-driven attacks by NPCs
- Attack odds depend on: the **value of a site's stockpile** (Nutrillium hybrids count, [0064](0064-nutrillium-hybrids.md)), the Enclave's **favor tier**, whether the site is within its **reach**, and the **defenses it can see**. Visible defenses deter.
- A **threat readout** shows each site's attack likelihood. The Commander lowers it by spreading stockpiles, building defenses and placing bunkers: the readout for the colony layout's hands-on layer ([0067](0067-hands-on-play.md), [0069](0069-structures-and-colony-building.md)), not a new puzzle.

### 74h. Who attacks unprovoked
Only Enclaves at **Unfriendly or worse**, within their reach. Neutral and friendlier factions never attack unprovoked. A.R.I. enforcement is its own system.

### 74i. Favor effects
Plunder costs favor with the victim and ripples under the normal rules ([0029](0029-favor-system.md), [0034](0034-opinions-of-commanders.md)). **Raiding a faction during its own crisis** (a plague, a disaster, an active Galactic Appeal, [0071](0071-missions-and-contracts.md)) ripples much harder.

### 74j. Where plunder goes
- Stockpiles destroyed in the fighting become **salvage** at the site.
- Raided materials travel **in transit** to the attacker's nearest site with storage, so they can be **intercepted on the way home** by the defender or their allies.

### 74k. Structure damage
Raids damage and can disable structures, but never destroy essential home world structures ([0069](0069-structures-and-colony-building.md)). Damage done while the Commander is offline counts toward the daily cap.

## Alternatives considered
- **Home world fully safe:** removes all risk at the core; the floor already guarantees survival.
- **Uncapped raid takes:** a single raid could empty a site; cargo capacity makes raiding a logistics problem.
- **Protection by favor cost alone:** a strong Commander could still profit from bullying.
- **No offline cap:** a player could return to an empty civilization (rule 11).

## Consequences
- Solvability tests: stacked raids, conquest and interception while offline stay under the daily cap and above floors.
- New terms: Raid, Conquest, Interception, Raid Cooldown, Bunker (sheltering), Offline Loss Cap, Threat Readout.
- Numbers (raid shares, cooldown length, diminishing returns, the milestone-gap curve, the offline cap, attack odds, bunker and vault shelter) go to Q102.
