# 0080 — The line of defection

Status: Accepted
Date: 2026-12-18
Area: Design + Lore
Resolves: Q55
Completes: [0027](0027-ari-presence-and-defection.md) (what makes a defector, how enforcement scales, where A.R.I. forces come from), [0028](0028-factions-and-unified-favor.md) (how the warning before the point of no return is shown)
Related: [0011](0011-home-world-and-hold-strength.md), [0029](0029-favor-system.md), [0032](0032-life-layers-and-enclaves.md), [0037](0037-earth-climate-and-location.md), [0049](0049-nt7-clock-and-offline-safeguard.md), [0059](0059-combat.md), [0061](0061-no-unwinnable-states.md), [0062](0062-no-win-audit-floors.md), [0064](0064-nutrillium-hybrids.md), [0065](0065-the-home-world.md), [0066](0066-milestones.md), [0071](0071-missions-and-contracts.md), [0079](0079-internal-factions.md)

## Context
[0027](0027-ari-presence-and-defection.md) made defection permanent and stance gradual, and [0028](0028-factions-and-unified-favor.md) required a clear warning before the point of no return. [0066](0066-milestones.md) said enforcement scales with the defector's milestone. Q55 asked what exactly makes a defector, how the warning is shown, how enforcement scales, where A.R.I. forces come from given Earth is off the map ([0037](0037-earth-climate-and-location.md)), and whether A.R.I. can cast out a loyal Commander. [0079](0079-internal-factions.md) left purging open loyalists before defection to this question.

## Decision

### What makes a defector (55a)
There are three routes, and every one is visible in advance:
- **Declaration of Independence:** the Commander chooses to break with A.R.I., at any time, after an explicit confirmation.
- **Defining Acts:** a short list of acts that are defection in themselves: attacking A.R.I. forces or an A.R.I. Station, and purging open loyalists (below). The UI flags each one beforehand, and it needs a confirmation that says plainly "this is defection."
- **Censure:** when A.R.I. favor reaches **Hated**, A.R.I. opens a Censure. It ends in defection unless the Commander makes amends.

### The warning (55b)
- An **A.R.I. stance meter** shows A.R.I. favor with the line of defection marked on it.
- Warnings escalate with A.R.I. favor, in A.R.I.'s own voice:
  - **Unfriendly:** Reprimands.
  - **Hostile:** a formal Warning. Orders get harsher and A.R.I. Contracts dry up.
  - **Hated:** a **Censure** opens for about **3 real days**, a little longer than the collapse warning ([0062](0062-no-win-audit-floors.md)). It lists the ways back: pay tithe arrears, fill an order, hand over a Nutrillium hybrid, or pay a fine. Climbing out of Hated closes the Censure.
  - **Final Notice** for the Censure's last day.
- **Offline safeguard:** a Censure can't end in defection until the Commander has logged in and seen the Final Notice, and at least 1 more real day has passed since.
- Passive drift can't open a Censure: favor fades toward Neutral. Only the Commander's acts (declining the tithe, refusing orders or a hybrid, defiance) push A.R.I. favor down.

### Enforcement (55c)
Enforcement scales with the defector's milestone ([0066](0066-milestones.md)). In addition:
- **Grace period:** battalions launch from the nearest A.R.I. Station and travel under the normal travel rules. A defector gets real time to prepare, and an early defector far from a Station gets more.
- **Enforcement Pressure:** a per-defector value. It jumps on defection (higher for an Oathbreaker), rises with provocations (a purge, keeping hybrids, raiding A.R.I.), and decays over time. Pressure times milestone sets how often battalions come and how strong they are.
- **Hold strength applies** ([0011](0011-home-world-and-hold-strength.md)): battalions strike outer holdings, ships and Routes, never the home world.
- **A cap:** enforcement can't drain a defector below the floors ([0062](0062-no-win-audit-floors.md)), and its offline losses follow the offline caps.
- **Defeating battalions pays:** salvage, and favor with Enclaves that hate A.R.I.
- Battalions use the normal combat rules ([0059](0059-combat.md)).

### A.R.I. Stations (55d)
- **7–12 A.R.I. Stations per galaxy**, placed by the seed (deterministic, never stored as generated content).
- A Station is where A.R.I. Orders and the tithe are delivered, where A.R.I. Credits are spent, and where enforcement battalions launch. A.R.I.'s forces in the galaxy were dispatched from Earth ([0037](0037-earth-climate-and-location.md)); in play they come from the Stations.
- A defector can besiege a Station and **disable it for a time**, which gives its region a reprieve. A.R.I. is vast, so a disabled Station is always restored. Disabling one is a public change that also affects loyal Commanders nearby, resolved by the rules.

### Casting out (55e)
A.R.I. casts out a Commander only through a Censure. It never casts out anyone above Hated, and never without the full warning.

### Loyalists before defection (55f)
- **Purging open loyalists** is a Defining Act: defection and an Atrocity at once, under one combined confirmation. Its other costs follow [0079](0079-internal-factions.md).
- **Suppressing** open loyalists costs heavy A.R.I. favor (and is tyrannical conduct), but isn't defection by itself.

### The Pledge (55g)
- A Commander may explicitly commit to A.R.I. with a **Pledge**: a stronger A.R.I. Loyalist faction, better rewards and A.R.I. technology.
- Pledged Commanders may be offered A.R.I. Contracts against defectors. These never target a Commander more than 2 milestones below them (design rule 5).
- Defecting after a Pledge makes the Commander an **Oathbreaker**: higher starting Enforcement Pressure.
- Pledging is optional; neither pledging nor staying unpledged is strictly better (design rule 10).

### At the moment of defection (55h)
- A.R.I. Orders, the tithe, A.R.I. Contracts and supply drops stop. A.R.I. Standard Protocols already known are kept.
- A.R.I. Credits held are worthless to A.R.I. but keep their value with Enclaves ([0039](0039-currency-and-trade-value.md)).
- A.R.I. Loyalists go underground ([0079](0079-internal-factions.md)).
- Enclaves that like A.R.I. lose favor with the defector; those that hate it gain favor ([0032](0032-life-layers-and-enclaves.md)).
- Pledged Commanders who trade with a defector lose A.R.I. favor.
- A **Defection Event** marks the moment in the writing layer, like a milestone event.

## Consequences
- Nobody becomes a defector by surprise: every route is either a confirmed choice or a multi-day Censure the Commander has seen (design rules 10 and 11).
- Stations give A.R.I. a physical presence on the map, sources for travel-time warnings, and targets for defectors, without placing Earth.
- New numbers question **Q106**: Censure length and fine, warning thresholds, Enforcement Pressure rates and decay, battalion size per milestone, Station placement and siege strength, disable duration, the Pledge's rewards, the Oathbreaker penalty.
