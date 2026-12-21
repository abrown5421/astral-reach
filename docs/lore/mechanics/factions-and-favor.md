# Factions and Favor

Status: Canon for decided rules ([0099](../decisions/0099-favor-numbers.md), [0027](../decisions/0027-ari-presence-and-defection.md), [0028](../decisions/0028-factions-and-unified-favor.md), [0029](../decisions/0029-favor-system.md), [0033](../decisions/0033-favor-holders-and-internal-factions.md), [0079](../decisions/0079-internal-factions.md)). Items marked *(proposed)* or listed as open are not settled.

## Who you deal with

Since [0032](../decisions/0032-life-layers-and-enclaves.md):
- A **civilization** is a state, empire, or polity: each Enclave's state, and each Commander's people.
- A **faction** is a sub-group within or across civilizations: guilds, rebel cells, corporations, religious orders, political parties. **A.R.I.** and **breakaway rebels** are factions.
- **Both civilizations and factions hold favor** and can be parties to diplomacy and conflict ([0033](../decisions/0033-favor-holders-and-internal-factions.md)). Civilizations sign formal treaties and wage open war; factions make deals and wage their own kinds of conflict (raids, insurgencies, enforcement battalions).
- **No special parent rule:** a civilization and its factions simply hold opinions of each other, and the ripple effect handles the rest. Helping rebels the government hates costs you with the government.
- **A.R.I.** is a faction operating across every human civilization: its own assets in the galaxy, plus loyalists inside every Commander's civilization.
- **Unclassified Life (ULs) holds no favor.**
- **Other Commanders hold no favor,** and dealing with them never affects favor.
- Below, "faction" in tables means any favor holder (civilization or faction).

- Civilizations and factions have **opinions of each other**: random at generation, and they shift over time. Each Enclave's opinion of A.R.I. is random too, from hatred to love.
- **NPC factions act on their own** ([0030](../decisions/0030-living-npc-factions.md)): their history (rise, decline, wars between NPC factions, drifting opinions) comes from the seed, and factions in contact with Commanders also react to events through timers.
- Siding with one faction affects your standing with others. You can't please everyone, and no faction is the "right" one ([0026](../decisions/0026-ari-alignment-and-player-freedom.md)).

## Favor

**Favor** is a Commander's standing with a faction: a number from **0 to 100**, shown as a tier.

| Tier | Lower bound | Upper bound | Range |
|------|-------------|-------------|-------|
| **Hated** | 0.00 | 14.29 | [0, 14.29) |
| **Hostile** | 14.29 | 28.57 | [14.29, 28.57) |
| **Unfriendly** | 28.57 | 42.86 | [28.57, 42.86) |
| **Neutral** | 42.86 | 57.14 | [42.86, 57.14) |
| **Friendly** | 57.14 | 71.43 | [57.14, 71.43) |
| **Allied** | 71.43 | 85.71 | [71.43, 85.71) |
| **Loved** | 85.71 | 100.00 | [85.71, 100] |

### What changes favor
- **Direct actions:** trading, treaties, fulfilling or refusing requests, war, A.R.I. orders.
- **Ripple effect:** gaining favor with faction A raises it a little with A's friends and lowers it with A's enemies.
- **Fading:** favor doesn't last. It runs on "what have you done for me lately?" It fades toward each holder's **rest point** (Neutral; A.R.I. Friendly before defection, no fading after), halving the distance every 7 days ([0099](../decisions/0099-favor-numbers.md)).

### What favor does
| Higher tiers | Lower tiers |
|--------------|-------------|
| Better trade prices | Embargoes |
| Treaties | Refused contact |
| Technology exchange | Raids |
| Safe passage | War |
| Faction-specific Contracts ([0071](../decisions/0071-missions-and-contracts.md)) | |

## Who you hold favor with

| Faction | Notes |
|---------|-------|
| **Your own people** | **The most important favor of all.** Your civilization is made of **internal factions** (below), each with its own favor; your people's overall favor is their **influence-weighted average**. Low favor brings unrest and lower output; extreme lows bring mutiny, rebellion, breakaway, and finally the end of the game (below). A successor starts with reduced favor and earns it back through prosperity ([succession](succession.md)). |
| **Your crew** | An internal faction. Crew morale is your favor with it. Lowered by supporting A.R.I., among other things. |
| **Colonists** | An internal faction from founding on. Favor follows food, housing, safety, health and how you rule; it drives growth and output ([0065](../decisions/0065-the-home-world.md)). |
| **A.R.I. loyalists** | An internal faction present in every Commander's civilization. |
| **The Academy, the Guilds, the Guard, the Exchange, the Remembrance, Frontier** | Internal factions that appear as the civilization grows (see [Internal factions](#internal-factions)). |
| **Conquered peoples** | One internal faction per conquered population; they integrate after a sustained period at good favor. |
| **A.R.I.** | Assumes your support by default. Shifts gradually with decisions. Defection is permanent, with a clear warning before the point of no return: Reprimand, Warning, then a Censure at Hated ([A.R.I. alignment](ari-alignment.md), [0080](../decisions/0080-the-line-of-defection.md)). |
| **Enclaves** | Each has a random opinion of A.R.I. Supporting A.R.I. raises favor with Enclaves that like A.R.I. and lowers it with those that don't. Uplifting a pre-spacefaring Enclave earns its favor (Loved for a Free Uplift, lower for a Chartered one), and others react by their seeded view of uplift ([0085](../decisions/0085-uplift.md)). Infecting an Enclave with disease lowers it ([medicine](medicine.md)). |
| **Other Commanders** | **No favor.** They're real people who form their own opinions. Relationships run only through relationship states ([encounters](encounters.md)). **Your own people have no opinions of other Commanders**; only Enclaves and A.R.I. do ([0034](../decisions/0034-opinions-of-commanders.md)). Helping or harming a Commander **ripples** through Enclaves' opinions of them at about half strength; only actions you choose count, and you can see Enclave opinions of them before acting. |

## Internal factions

Decided in [0079](../decisions/0079-internal-factions.md). A fixed set; each appears when there's a reason for it, announced by an event.

| Faction | Appears | Wants | Objects to | Trouble at low favor |
|---|---|---|---|---|
| **Crew** | Start | Ship upkeep, fair orders, independence from A.R.I. | Supporting A.R.I., reckless losses | Mutiny risk |
| **Colonists** | First wave woken | Needs met, growth | Shortages, war at home, tyranny | Growth falls |
| **A.R.I. Loyalists** | Start | Supporting A.R.I., the tithe, its orders | Defiance, defection | Sabotage, reports to A.R.I. |
| **The Academy** | First education or research structure | Research, Genetics, exploration, solved puzzles | Neglected science, limits on Genetics | Slower research and readouts |
| **The Guilds** | First industrial jobs | Industry, steady work, safe workplaces | Accidents, idle industry, strip-mining bans | Strikes |
| **The Guard** | First defense force | Strong defenses, victories, respect | Military losses, appeasing enemies | Weaker defenses, desertion |
| **The Exchange** | First trade | Trade, open routes, peace with partners | War, embargoes, raids on routes | Worse prices, failed deals |
| **The Remembrance** | First death care structure | Death care, Earth's memory, humans staying human | Hybrids, heavy gene therapy, Atrocities | Protests, lower morale |
| **Frontier** | First holding outside the home system | Supplies, protection, local autonomy | Neglect, being cut off, taxes sent home | Remote holdings rebel first |
| **Conquered peoples** | Each conquest | Fair treatment, integration | Harsh rule, exploitation | Uprisings at their holding |

- **Influence:** each faction's weight combines its population share (jobs and location) with role clout (the Crew and the Guard punch above their numbers). Your people's favor is the influence-weighted average.
- **Managing:** Requests come from a specific faction; choices move factions through their wants and objections, with ripples between them; **prosperity** (needs met, food, safety) raises every faction a little.
- **After defection, Loyalists go underground:** win them over, suppress them (tyrannical conduct), or **purge** them: an Atrocity that costs every faction favor (the Remembrance and Colonists most), draws an A.R.I. enforcement surge, and kills population down to no lower than the protected floor. It ends sabotage for good.
- **Safeguards:** no event lowers any faction or the total by more than one tier; offline trouble is capped; only the combined total can end the game.

## Atrocities ([0063](../decisions/0063-genetics.md))

An **Atrocity** (a traced use of an engineered pathogen, exterminating a species, exterminating a conquered population, or purging the loyalist underground) costs huge favor with the victim and **ripples to everyone who learns of it**. Exterminating a species adds a second Atrocity.

## Collapse: losing your own people

The one way to lose the game.

1. **Unrest:** low favor with internal factions reduces output.
2. **Mutiny and rebellion:** at extreme lows, internal factions turn on you: the crew mutinies, colonies rebel.
3. **Breakaway:** rebellion **starts at the farthest holdings** and rebelling internal factions take them and break away. As favor keeps falling, the breakaway spreads **inward toward the home world** ([0036](../decisions/0036-quick-resolutions-batch-1.md)).
4. **Breakdown:** once there are rebels on the home world itself, the civilization begins breaking down badly.
5. **Game over:** losing **all** of your people's combined favor ends the game. The player starts over.

This is the **first dead-end path** in the game and the only exception to "losing never ends a player's game" (CLAUDE.md design rule 8).

**A long absence can't cause collapse by itself** ([0049](../decisions/0049-nt7-clock-and-offline-safeguard.md)): absence-driven losses (such as starvation while offline) stop short of collapse until the player logs in and can respond. Collapse is clearly signaled well before it becomes unavoidable ([0082](../decisions/0082-collapse-and-retirement.md)).

- **No single event lowers favor with your own people by more than one tier**, and **collapse needs a warning period of at least about 2 real days**, with recovery actions clearly offered ([0062](../decisions/0062-no-win-audit-floors.md)).

### Warnings, ways out, and what follows ([0082](../decisions/0082-collapse-and-retirement.md))

- **Stages by combined favor:** Unfriendly brings **Unrest** (lower output; the faction panel shows who and why). Hostile brings **Rebellion** (outer holdings rebel, farthest first). Hated opens a **Collapse Crisis** of about 3 real days, with rebels on the home world and a **Final Warning** on the last day.
- **Game over** happens when a Crisis expires with combined favor still Hated, and never before the Commander has seen the Final Warning plus at least 1 more real day. Climbing back to Hostile closes the Crisis.
- **Ways out**, at least one always affordable: **Concessions** (autonomy for holdings or factions; costs control and output), **Amnesty** (pardon rebels; costs Guard favor), **Relief** (food, materials or currency), and **Abdication** (step down and pick a successor early; combined favor resets to Unfriendly, lost holdings stay lost).
- **Breakaways:** rebel holdings become a living NPC civilization, Hostile at first, which can be won back by treaty (**Reintegration**) or conquest.
- **After game over** the civilization becomes a **Successor State**: rebels seize it and rebrand it, and it lives on as an NPC neighbor. The fall enters the galaxy's history.
- **Retire Command:** a player may end a civilization voluntarily. It becomes an **Heir State** shaped by whichever internal faction inherits (seeded from influence and favor): a peaceful state under the Remembrance, a military regime under the Guard, a trading empire under the Exchange, and so on. The writing layer tells the story.
- **Restarting:** a new Commander in a newly enrolling galaxy (or the same one if it's still enrolling); nothing that gives an advantage carries over. The account keeps a **Chronicle** of past civilizations.

## Numbers ([0099](../decisions/0099-favor-numbers.md))

- **Ripples** go one hop: 25% of the change times the receiver's opinion (12.5% through a Commander). Atrocities also reach every holder in the same sector.
- **Offline floor:** ambient losses (not the Commander's own commands) can't take combined favor below Unfriendly, or one faction below Hostile, until 12 real hours after the Commander returns.
- Starting favor, influence clout, trouble sizes, integration, the underground, purge and Atrocity numbers are in [0099](../decisions/0099-favor-numbers.md).

## Open

- The reaction rules NPC factions follow ([0030](../decisions/0030-living-npc-factions.md)).
