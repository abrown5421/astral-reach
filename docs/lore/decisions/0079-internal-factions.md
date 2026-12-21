# 0079 — Internal factions

Status: Accepted, completed by [0099](0099-favor-numbers.md)
Date: 2026-12-18
Area: Design + Lore
Resolves: Q63
Completes: [0033](0033-favor-holders-and-internal-factions.md) (which internal factions exist, and how the combined total is weighted)
Related: [0026](0026-ari-alignment-and-player-freedom.md), [0027](0027-ari-presence-and-defection.md), [0029](0029-favor-system.md), [0049](0049-nt7-clock-and-offline-safeguard.md), [0062](0062-no-win-audit-floors.md), [0063](0063-genetics.md), [0065](0065-the-home-world.md), [0070](0070-colony-simulation.md), [0071](0071-missions-and-contracts.md), [0072](0072-plunder-and-raids.md)

## Context
[0033](0033-favor-holders-and-internal-factions.md) made a Commander's people a set of internal factions whose combined favor decides collapse, and named the Crew and A.R.I. loyalists; [0065](0065-the-home-world.md) added Colonists and [0072](0072-plunder-and-raids.md) conquered populations. Q63 asked which factions exist and how the total is weighted.

## Decision

### 63a. A fixed set that appears as the civilization grows
Not random: every Commander knows the possible factions. Each appears when there's a reason for it, announced by an event. Which ones a civilization has, and their size, follow from what the Commander builds.

### 63b. The factions

| Faction | Appears | Who they are | Wants | Objects to |
|---|---|---|---|---|
| **Crew** | Start | The vessel's crew, later the spacefaring service | Ship upkeep, fair orders, independence from A.R.I. | Supporting A.R.I., reckless losses |
| **Colonists** | First wave woken | The general population | Needs met ([0070](0070-colony-simulation.md)), growth | Shortages, war at home, tyranny |
| **A.R.I. Loyalists** | Start | People still loyal to A.R.I. | Supporting A.R.I., paying the tithe, following its orders | Defiance, defection |
| **The Academy** | First education or research structure | Scientists, doctors, engineers | Research, Genetics, exploration, solved puzzles | Neglected science, limits on Genetics |
| **The Guilds** | First industrial jobs | Miners, refiners, builders | Industry, steady work, safe workplaces | Accidents, idle industry, strip-mining bans |
| **The Guard** | First defense force | The military | Strong defenses, victories, respect | Military losses, appeasing enemies |
| **The Exchange** | First trade | Merchants and traders | Trade, open routes, peace with partners | War, embargoes, raids on routes |
| **The Remembrance** | First death care structure | Keepers of Earth's memory and human tradition | Death care, the Hall of Remembrance, humans staying human | Hybrids, heavy gene therapy, Atrocities |
| **Frontier** | First holding outside the home system | Settlers at distant holdings | Supplies, protection, local autonomy | Neglect, being cut off, taxes sent home |
| **Conquered peoples** | Each conquest | One faction per conquered population | Fair treatment, then integration | Harsh rule, exploitation |

The factions pull against each other (the Guard and the Exchange over war, the Academy and the Remembrance over Genetics, Loyalists and the Crew over A.R.I., the Guilds and Colonists over strip mining), so no path pleases everyone (rule 10). The Remembrance and its allies are the "factions that object" to engineered pathogens ([0063](0063-genetics.md) k5).

### 63c. Weight: influence
Each faction's **influence** combines its **population share** (by jobs, e.g. industrial jobs feed the Guilds, and by location, remote holdings feed Frontier) with **role clout** (small but powerful groups such as the Crew and the Guard). Influence is shown as a percentage. **Your people's favor is the influence-weighted average** of the factions' favor.

### 63d. Local trouble before collapse
A faction at low favor causes trouble in its own area: the Guilds strike (industry output), the Academy slows research and puzzle readouts, the Guard weakens defenses and deserts, the Exchange worsens prices, the Crew risks mutiny, Colonists' growth falls, Frontier holdings rebel first, Loyalists sabotage and report to A.R.I., the Remembrance protests (morale), conquered peoples rise up at their holding. **Game over comes only from the combined total** ([0029](0029-favor-system.md)).

### 63e. Managing factions
- **Requests** ([0071](0071-missions-and-contracts.md)) come from a specific faction and raise favor with it.
- **Choices** move factions through their wants and objections, with ripples between factions, which hold opinions of each other.
- **Prosperity** (needs met, food, safety) raises every faction a little. It's the universal way up.

### 63f. Changes over time
- **Conquered peoples integrate:** after a sustained period at good favor, they merge into the regular factions.
- **Loyalists after defection** become an **underground**: sabotage risk, shrinking slowly. The Commander can win them over, **suppress** them (tyrannical conduct, Q48), or **purge** them:
  - **only after defection** (purging open loyalists before then is a defection question, Q55);
  - **an Atrocity**: huge favor costs, rippling to every Enclave and faction that learns of it ([0063](0063-genetics.md));
  - every internal faction loses favor, the Remembrance and Colonists most, the Remembrance longest; the Guard may approve slightly; it counts as tyrannical conduct;
  - A.R.I. answers with a surge of enforcement battalions;
  - it kills population equal to the loyalists' share, **never below the protected floor** ([0065](0065-the-home-world.md));
  - it ends loyalist sabotage and reports for good;
  - it needs explicit confirmation after a clear warning.
- **A successor** starts with reduced favor across all factions.

### 63g. Safeguards (rule 11)
- No single event lowers any faction, or the combined total, by more than one tier ([0062](0062-no-win-audit-floors.md)); a purge is no exception.
- Offline, a faction's trouble is capped and drift can't cause collapse ([0049](0049-nt7-clock-and-offline-safeguard.md)).
- Prosperity always offers a way up.

### 63h. The faction panel
Shows each faction's influence, tier, trend, current demands and the trouble it's causing. No puzzle: favor is the consequence layer every other system's choices feed into.

## Alternatives considered
- **Generated factions per civilization:** less predictable to plan around, and harder to balance.
- **A flat average by headcount:** a 90-person crew would stop mattering once colonies grow.
- **Collapse driven by any single faction:** one angry group could end the game, against rule 11.
- **No purge option:** keeps the game lighter, but the theme is A.R.I.'s willingness to destroy life; the player may choose to become that, at Atrocity cost.

## Consequences
- Sim: faction emergence triggers, influence from jobs, location and clout, the weighted total, local trouble effects, integration, the underground, purge.
- UI: the faction panel.
- New terms: the faction names, Influence, Underground, Suppression, Purge, Integration, Prosperity.
- Numbers (influence clout, trouble thresholds and strength, integration time, underground shrink rate, purge costs) join Q57.
