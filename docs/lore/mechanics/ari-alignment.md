# A.R.I. Alignment

Status: Draft. The principle and A.R.I.'s presence are decided ([0026](../decisions/0026-ari-alignment-and-player-freedom.md), [0027](../decisions/0027-ari-presence-and-defection.md)); the line of defection is decided by [0080](../decisions/0080-the-line-of-defection.md); everything marked *(proposed)* is open.
Lore: [story spine](../story/story-spine.md)

## Principle

A.R.I. is an intergalactic empire, present in every galaxy and a dominant presence throughout the game. Its orders, rewards and attacks scale with each Commander's milestone, for balance only ([0066](../decisions/0066-milestones.md)). Each Commander decides whether to support it or go their own way. **Both paths have real risks and rewards. Neither is right.**

## Commander style is made of several axes

A Commander's character isn't a single slider. It combines independent choices, for example:

| Axis | Range (examples) |
|------|------------------|
| **A.R.I. stance** | Loyal ↔ Aligned ↔ Independent ↔ Severed |
| **Conduct** | Diplomatic ↔ Transactional ↔ Pragmatic ↔ Authoritarian ↔ Tyrannical |
| **Pursuit** | Exploration, expansion, war, trade, civic, … |

Any combination is valid: a tyrannical A.R.I. loyalist, an exploring armada with a slight A.R.I. lean, a diplomatic regime that has broken away. Style is tracked from the Commander's acts and shown publicly as a **Reputation**, with modest effects that trade one advantage for another ([0081](../decisions/0081-commander-style.md)):

- **A.R.I. stance** is A.R.I. favor plus Pledge or defection state ([0080](../decisions/0080-the-line-of-defection.md)).
- **Conduct** is one value in five bands. Diplomatic: warm first contacts, better long-term treaties, slower favor fade, but weaker demands and a softer-target look. Transactional: better deals and prices, cheap paid settlements, but neutral first contacts, faster fade and sharper penalties for broken deals. Pragmatic: no standing bonuses or penalties; each act judged on its own. Authoritarian: fewer casual raids, weightier demands, Guard approval, but a small first-contact hit, slow unrest and steeper treaty concessions. Tyrannical: feared (demands and surrenders accepted, raids rare), but low Enclave favor, fast unrest and costly treaties. It drifts slowly back toward Pragmatic.
- **Pursuit** is a descriptive label from where effort goes; no stat effects.
- **Succession** moves Conduct toward the chosen successor's leaning; at least one candidate always differs by a band. Each Commander earns an **Epithet**. Atrocities stay in the galaxy's history for good; their weight on Conduct fades very slowly.

## Decided ([0027](../decisions/0027-ari-presence-and-defection.md))

- **A.R.I. is physically present** as a human faction with its own forces. **Enforcement battalions** attack defectors.
- **A.R.I. assumes support by default** and issues **orders** for Nutrillium and other mined materials from the start.
- **Supporting A.R.I. brings rewards, but can lower crew morale.** Its effect on alien favor depends on each Enclave's (random) opinion of A.R.I. ([0032](../decisions/0032-life-layers-and-enclaves.md)).
- **Defection is permanent.** Defectors and A.R.I.'s enemies stay enemies.
- **Stance shifts gradually** through decisions made across the game. It's part of the wider [factions and favor](factions-and-favor.md) system.

## Risks and rewards *(proposed examples beyond the decided ones)*

| | Rewards | Risks |
|---|---|---|
| **Supporting A.R.I.** | Nutrillium and supply drops; A.R.I. technology; backing in conflicts; faster unlocks | **Lower crew morale** *(decided)*; **lower favor with Enclaves that dislike A.R.I.** *(decided)*; orders drain your Nutrillium; orders that cost lives; inheriting A.R.I.'s enemies |
| **Defecting** | Keep all your Nutrillium; free to deal with A.R.I.'s enemies; unique independent unlocks; possibly better favor with your people | **Enforcement battalions** *(decided)*; **permanent** *(decided)*; no A.R.I. support; loyalist factions within your population; embargo by A.R.I.-aligned civilizations |

## Proposed

- *(Decided by [0080](../decisions/0080-the-line-of-defection.md): Pledged Commanders may get Contracts against defectors, never more than 2 milestones below them.)*

## Eradication contracts ([0063](../decisions/0063-genetics.md), [0071](../decisions/0071-missions-and-contracts.md))

A.R.I. offers Commanders Contracts to engineer pathogens against species that stand between it and Nutrillium: reduce the population by X% so A.R.I. can mine. The reward is A.R.I. Credits, A.R.I. favor, and a modest amount of Nutrillium, small next to what A.R.I. takes. Every cost of engineered pathogens still applies, including Atrocities. Every Commander can face the same kind of offer. Declining is a choice too.

## Nutrillium hybrids ([0064](../decisions/0064-nutrillium-hybrids.md))

A.R.I. always learns of a Commander's Nutrillium hybrid and demands it, with its Genome. Complying earns large A.R.I. favor and rewards; refusing costs massive favor, counts heavily toward defection, and draws enforcement battalions to the holding. Each additional creature kept in refusal costs more.

## A.R.I. Contracts ([0071](../decisions/0071-missions-and-contracts.md))

A.R.I. offers Contracts that scale with the Commander's milestone, from mundane (survey for Nutrillium, recover a derelict's cargo) to dark (eradication, seizing an Enclave's Nutrillium, suppressing a rebellion). Declining costs a little A.R.I. favor. Defectors get none; factions hostile to A.R.I. offer Contracts against it instead.

## Colonial Charter ([0065](../decisions/0065-the-home-world.md))

At founding, A.R.I. issues a Colonial Charter with a **Nutrillium tithe**. Paying earns A.R.I. favor; declining slowly moves the Commander toward defection. The tithe is **reversible**: a Commander can stop paying at any time, at a cost in A.R.I. favor, and start again later. It never takes stocks below the floors.

## Uplift ([0085](../decisions/0085-uplift.md))

A **Free Uplift** of a pre-spacefaring Enclave creates a new Nutrillium competitor: a heavy A.R.I. favor loss that counts toward defection, heavier for a full uplift. A **Chartered Uplift** earns A.R.I. favor instead, but the Enclave becomes an A.R.I. Client that pays a Nutrillium tithe and grows resentful. Defectors can't charter.

## The line of defection ([0080](../decisions/0080-the-line-of-defection.md))

**Three routes, all visible in advance:**
- **Declaration of Independence:** a deliberate, confirmed break, at any time.
- **Defining Acts:** attacking A.R.I. forces or a Station, or purging open loyalists. Flagged and confirmed as defection.
- **Censure:** opens when A.R.I. favor reaches Hated.

**The warning.** The A.R.I. stance meter marks the line. Unfriendly brings Reprimands; Hostile a formal Warning (harsher orders, fewer Contracts); Hated opens a **Censure** of about 3 real days listing the ways back (tithe arrears, an order, a hybrid, a fine), ending with a **Final Notice**. A Censure can't end in defection until the Commander has seen the Final Notice and at least 1 more real day has passed. Passive drift never opens one. A.R.I. casts out a Commander only this way.

**Suppressing** open loyalists costs heavy A.R.I. favor; **purging** them is a Defining Act and an Atrocity.

**The Pledge.** A Commander may explicitly commit to A.R.I.: a stronger Loyalist faction, better rewards and technology, and possible Contracts against defectors (never more than 2 milestones down). Defecting after a Pledge makes an **Oathbreaker**.

**At defection:** orders, tithe, A.R.I. Contracts and supply drops stop; known Standard Protocols stay; A.R.I. Credits keep their value with Enclaves; Loyalists go underground; Enclaves shift with their view of A.R.I.; Pledged Commanders trading with the defector lose A.R.I. favor. A **Defection Event** marks the moment.

## Enforcement and A.R.I. Stations

- **Beacons** ([0086](../decisions/0086-distress-beacons.md)): A.R.I. answers a beacon only with high A.R.I. favor and a Station in range. A defector's beacon in range of a Station always draws an attack.

- **7–12 A.R.I. Stations per galaxy**, seeded: orders and tithe delivery, A.R.I. Credits, and battalion launches. A defector can besiege one and disable it for a time (a regional reprieve); A.R.I. always restores it.
- Battalions travel from the nearest Station under normal rules, which gives every defector a grace period.
- **Enforcement Pressure** jumps on defection (more for an Oathbreaker), rises with provocations, and decays. Pressure times milestone sets battalion frequency and strength.
- Battalions strike outer holdings, ships and Routes, never the home world; enforcement can't drain a defector below the floors. Defeating them yields salvage and favor with Enclaves that hate A.R.I.

## Open

- **Q106:** the numbers for all of the above.
- *(Settled: A.R.I. can't cast out a loyal Commander; only defection ends the relationship, [0101](../decisions/0101-finishing-the-tickets-and-defaults.md).)*
