# 0066 — Milestones

Status: Accepted, amended by [0068](0068-logistics.md), [0077](0077-trade.md), completed by [0098](0098-milestone-numbers-and-the-translocator.md)
Date: 2026-12-15
Area: Design + Lore
Resolves: Q49
Amends: [0025](0025-story-spine-and-milestones.md) (A.R.I. is an intergalactic empire), [0045](0045-ship-to-civilization.md) (when the Sector stage begins; the Vessel stage's star chart)
Related: [0026](0026-ari-alignment-and-player-freedom.md), [0027](0027-ari-presence-and-defection.md), [0041](0041-disease-and-medicine.md), [0055](0055-department-mechanics.md), [0056](0056-jump-drive-repair.md), [0059](0059-combat.md), [0061](0061-no-unwinnable-states.md), [0063](0063-genetics.md), [0064](0064-nutrillium-hybrids.md), [0065](0065-the-home-world.md)

## Context
0025 set 20–25 milestones ending in Galactic Empire, with the early phases fixed. Many systems already hang unlocks on milestones (interface stages, storage, survey capability, department levels, jump stages, comms range, treatment research, Genetics, Nutrillium hybrids). Q49 asked how milestones are earned, what they unlock, whether they can be lost, and how Galactic Empire works when up to 25 Commanders share a galaxy.

## Decision

### 49a. How a milestone is earned
Each milestone has **one core requirement** (usually population or reach) plus **path requirements: meet any 2 of 3.**
- **Expansion:** holdings, settled or conquered.
- **Development:** structures, department levels, industry.
- **Influence:** favor with Enclaves, trade, alliances.

Builders, expanders and diplomats all progress; no path is the single right one (shared-galaxy rule 10).

### 49b. Awarding (developer's change)
- Milestones are awarded **automatically and in order** once their criteria are met. Criteria can be met in any order.
- Each comes with a **milestone event**: text from the writing layer and a message from A.R.I.
- **One moment per milestone.** If several are earned at once, each is shown on its own: when the Commander closes one milestone event, the next one opens. It reads as several accomplishments, never a skipped step. (The sim awards them all at once; the interface presents them in sequence.)
- A Commander who founds before repairing the drive is awarded Survey at Landfall.

### 49c. Never lost
Milestones are never lost. War and neglect already take holdings; losing milestones too would stack losses (rule 11). Anything tied to what a Commander holds shrinks on its own. Milestones belong to the civilization, so succession doesn't affect them.

### 49d. What milestones unlock
Each milestone unlocks new things from: interface stages and panels; departments; department level caps; storage and cargo; survey capability; jump stages; comms range; treatment research; structure types (Q72); governance tools (policies, governors); diplomacy options; successor options.
- **Every milestone should bring something new** (developer's principle). Milestones without unlocks yet are left open for future content, not left empty.
- Threats grow with milestones ([0041](0041-disease-and-medicine.md)), but research for the matching treatments always unlocks alongside them.

### 49e. Pace (for an active player)

| Point | Real time |
|---|---|
| Landfall | Week 1 |
| Sector stage | ~3–4 weeks |
| Galactic stage | ~3–4 months |
| Galactic Empire | ~6–12 months |

The curve steepens. Standing orders keep progress going offline.

### 49f. Galactic Empire
Absolute thresholds, never a share of the galaxy, so several Commanders can reach it: holdings across several sectors, a large population, and strong influence with several Interstellar Powers or a military route, under the same 2-of-3 rule. The reward is a permanent title and an entry in the galaxy's history, with no power over other Commanders. Play continues.

### 49g. Visibility and "much weaker"
- A Commander's milestone is visible to anyone who has detected them. Enclaves take higher milestones more seriously.
- **"Much weaker" in combat ([0059](0059-combat.md)) means 3 or more milestones below the attacker** (the gap stays tunable in Q90).

### 49h. A.R.I. is an intergalactic empire; its pressure scales for balance (developer's change)
- **A.R.I. is presented as an empire from the start**: an **intergalactic empire present in every galaxy of the game**, vast beyond any Commander. All text and documents describe it that way. It is never framed as a small or growing power.
- **For balance, how much A.R.I. relies on and presses on a Commander scales with that Commander's milestone:** the size of its orders, its rewards, its tithe expectations, and its attacks.
- **Enforcement against a defector scales with the defector's milestone.** Early defectors face battalions sized for them, not the full weight of A.R.I. (part of Q55). In the story, an early defector simply isn't worth more of A.R.I.'s attention yet.
- The contrast is part of the theme: a Commander's final milestone, **Galactic Empire**, is one galaxy; A.R.I. spans all of them.

### 49i. Story beats
Certain milestones carry **A.R.I. story beats**: reveals about A.R.I. and Nutrillium. The same beat comes at the same milestone for everyone, with personalized text. What the reveals are waits for the A.R.I. story work (Q11).

### 49k. The ladder (working names)
Names avoid implying a style of rule, since how a Commander rules is their choice.

| # | Name | Typical core requirement | Unlocks |
|---|---|---|---|
| **Vessel stage** | | | |
| 1 | Expedition | Start | Bridge, system map, departments |
| 2 | Survey | Arrival system mapped | Local star chart, more cargo |
| **Home System stage** | | | |
| 3 | Landfall | Home world founded | Farming, Logistics, colony view, Colonial Charter; the PVP grace period starts |
| 4 | Settlement | First wave awake, first harvest | Department level 2, more storage |
| 5 | Small Colony | Population | Jump stage 2 (50 ly), comms to nearby systems |
| **Sector stage** | | | |
| 6 | Outpost | First holding | Sector map, holdings, governors, supply routes, Genetics |
| 7 | Colony | Population | Department level 3, shipyard, fleets |
| 8 | Township | Population + development | Policies |
| 9 | Planetary Society | Home world developed | Comms across the sector |
| 10 | Interstellar Colony | First holding in another system | Jump stage 3 (250 ly) |
| 11 | System Network | Holdings in several systems | Department level 4 |
| 12 | Stellar Nation | Population + reach | Diplomacy options |
| 13 | Multi-System Nation | Reach | Advanced structures |
| 14 | Sector Presence | Strong position in one sector | Large-scale logistics |
| 15 | Sector Power | Sector-scale reach | Jump stage 4 (1,000 ly), department level 5 |
| 16 | Regional Power | Holdings in several sectors | *Open: future unlocks* |
| **Galactic stage** | | | |
| 17 | Galactic Presence | Holdings in a distant sector | Galaxy map, galaxy-wide comms, diplomacy overview |
| 18 | Galactic Power | Reach + influence | Nutrillium hybrids possible |
| 19 | Great Power | | *Open: future unlocks* |
| 20 | Ascendancy | | *Open: future unlocks* |
| 21 | **Galactic Empire** | See 49f | Title, entry in the galaxy's history |

### Interface stages (amends 0045)
- The **Sector stage begins at the first holding anywhere** (milestone 6), since moons in the home system are holdings too.
- The **Vessel stage includes a local star chart** of systems within jump range (from milestone 2), so the jump stages have a map.

## Alternatives considered
- **Fixed criteria for everyone:** one path would be the right one.
- **A point pool from any source:** players would farm the cheapest source.
- **Throttling so only one milestone can be earned at a time:** penalizes efficient play and favors whichever path is slowest to cap; the sequential presentation keeps each moment without slowing anyone.
- **Losable milestones:** stacks with holding losses from war and neglect.
- **A.R.I. as a power that grows alongside the Commander:** contradicts the story; scaling is a balance rule, not A.R.I.'s size.

## Consequences
- Lore and glossary describe A.R.I. as an intergalactic empire.
- Interface: a queue of milestone events, shown one at a time.
- Q55 gains its scaling answer; Q90 gains "much weaker" = 3+ milestones.
- Numbers (population thresholds, path amounts, per-milestone criteria for 16–21) go to a new open question, Q96. Unlocks for 16, 19 and 20 stay open.
