# 0084 — Succession details and NT-7 longevity

Status: Accepted
Date: 2026-12-18
Area: Design + Lore
Resolves: Q41, Q31
Completes: [0015](0015-succession-of-command.md) (whose favor a Commander needs; NT-7 and lifespan), [0019](0019-commander-death-and-successors.md) (causes and timing of death, the successor bank, offline deaths)
Related: [0013](0013-time-scale.md), [0035](0035-ai-characterization.md), [0042](0042-medical-numbers.md), [0049](0049-nt7-clock-and-offline-safeguard.md), [0050](0050-losing-the-vessel.md), [0055](0055-department-mechanics.md), [0059](0059-combat.md), [0062](0062-no-win-audit-floors.md), [0079](0079-internal-factions.md), [0081](0081-commander-style.md), [0082](0082-collapse-and-retirement.md), [0083](0083-ai-model-and-spending.md)

## Context
Canon set death from old age between 81 and 150, a choice of 3 candidates from a successor bank with a focus each ([0019](0019-commander-death-and-successors.md)), reduced favor for a new Commander ([0015](0015-succession-of-command.md)), conduct leanings ([0081](0081-commander-style.md)) and Abdication ([0082](0082-collapse-and-retirement.md)). Disease can't kill a Commander ([0042](0042-medical-numbers.md)), and department heads age on their own ([0055](0055-department-mechanics.md)). Q41 asked about other causes of death, the age distribution, offline deaths, the bank, and favor. Q31 asked whether NT-7 extends lifespans.

## Decision

### Other causes of death (41a)
- **Assassination plots:** rare, more likely under low favor or harsh Conduct. A plot always arrives as a warning with counterplay (the Guard investigates, or a concession defuses it), never as a surprise death.
- **Leading in person:** opt-in. The Commander commands from the front for a combat bonus, and may die if the flagship is disabled ([0050](0050-losing-the-vessel.md)).
- **No random accidents.**

### When death comes (41b)
- The **death age is rolled from the seed** when a Commander takes command, and hidden. Odds rise each year past 80: most die in their 80s or 90s, and 150 (the hard cap) is rare.
- **Medical gives a health readout**, a vague band (robust, aging, frail), so the player can prepare without knowing the date.
- **From age 80 the player may name an Heir Designate** from a standing pool of 3 candidates that refreshes from time to time.

### Death while offline (41c)
- With an Heir Designate named, the heir takes over automatically.
- Without one, an **Interregnum**: standing orders run, a regent from the senior department heads holds the post, and the choice waits for the player. Favor loses no more during it than the absence floor allows ([0049](0049-nt7-clock-and-offline-safeguard.md)).

### The successor bank (41d)
- **Authored archetypes** (focus × conduct leaning) **filled with seeded individuals**: name, age, background and traits from the seed; bios from the writing layer ([0035](0035-ai-characterization.md), [0083](0083-ai-model-and-spending.md)).
- **Candidates come from within the civilization**: a Guard general, an Exchange magnate, an Academy scholar, a Colonist elder. Choosing one raises that faction's favor and slightly irritates its rivals ([0079](0079-internal-factions.md)).
- At least one candidate always differs in conduct by a band ([0081](0081-commander-style.md)).

### Favor (41e)
- **No separate personal favor.** A Commander needs the people's combined favor ([0079](0079-internal-factions.md)); low favor plays out through the collapse stages ([0082](0082-collapse-and-retirement.md)).
- **Succession dip:** a temporary "untested leader" penalty that fades while prosperity holds. It's never more than one tier and can't open a Collapse Crisis by itself (it floors at Hostile). An Abdication still resets favor to Unfriendly.

### Successor age (41f)
- **Candidates are 25–55.** Older candidates bring experience bonuses and a shorter reign; younger ones the reverse.
- **Candidates under 30 are an Unproven gamble:**
  - a larger succession dip (still within the one-tier limit and the Hostile floor);
  - an **Unproven period** in which favor swings are amplified both ways: successes raise favor much more than usual, failures cost more;
  - the longest possible reign.
  - It may pay off with a beloved young leader, or not.
- The one-tier-per-event safeguard ([0062](0062-no-win-audit-floors.md)) still applies during the Unproven period.

### NT-7 and lifespan (41g, Q31)
- **Longevity Regimen:** an optional NT-7 regimen for the Commander alone (metabolic slowing). It uses NT-7 every game year and pushes the hidden death age later, never past 150.
- The Colonists and the Remembrance resent Nutrillium spent on one person.
- Off by default; can stop at any time; never takes stocks below the floors.
- NT-7 doesn't extend the population's lifespans: succession stays a pillar ([0015](0015-succession-of-command.md)).

## Consequences
- Death is always foreseeable or opt-in: no succession arrives as an unanswerable surprise (design rule 11).
- Succession becomes a faction decision as well as a style decision.
- New numbers question **Q110**: death odds by age, plot odds, leading-in-person risk and bonus, heir pool refresh, succession dip size and fade, the Unproven multiplier and length, age bonuses, faction favor shifts, the Longevity Regimen's cost and effect.
