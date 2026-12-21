# Resources

Status: Canon for decided rules ([0038](../decisions/0038-resources-and-materials.md), [0039](../decisions/0039-currency-and-trade-value.md)). The material list is Draft.
Related: [travel](travel.md), [Nutrillium](../story/nutrillium.md), [factions and favor](factions-and-favor.md), [departments](departments.md)

## The loop

Find materials (explore, survey) → collect them (mine, harvest, salvage, trade, plunder) → stockpile them → use them directly, or refine them → build components and structures that grant new abilities → reach further and collect more.

## Materials

- About **80% real**, **20% invented** alien materials.
- **Three tiers:** raw → refined → components. Each material has its own path: some need refining, some are usable as harvested, some branch into different products depending on the process.
- **Each material has its own starting amount**; most start at zero. Every Commander starts with NT-7, NT-8, and NT-9. See [the starting manifest](#the-starting-manifest).

### Categories *(full list: [materials](../world/materials.md), Draft)*

| Category | Includes |
|----------|----------|
| **Nutrillium** | Ore; NT-1 to NT-9. NT-7 to NT-9 are the valuable ones; NT-1 to NT-6 can be stockpiled but are worth far less. |
| **Life support and crew sustenance** | Water, oxygen, nitrogen, hydrogen, carbon, food, medical supplies (Medpacs, Antivirals, Antibacterials, Antifungals) |
| **Structural and engineering stock** | Aluminum; titanium and steel alloys; polymers, resins, carbon/aramid composites; copper, gold, silicon/solder stock; lubricants, coolants, industrial gases |
| **Alien materials** | Invented; ~20% of the list; mostly rare and found farther from starting regions |

## Food and medicine ([0040](../decisions/0040-food-medicine-logistics.md))

- **Food** comes from ship stores and hunting at the start, then farming (from founding) and trade. No hydroponics.
- **Alien food:** biochemical similarity sets nutrition. Life similar to humans feeds well but carries more disease; very alien life is safe but barely nourishing, and some is toxic ([0046](../decisions/0046-logistics-timing-and-alien-nutrition.md)).
- **Logistics** (moving materials between places) unlocks at founding. The crew eats slowly over time: a real cost, never punishing early.
- **Medical supplies:** Medpacs from the start (broad, weaker); Antivirals, Antibacterials, and Antifungals unlocked through progression (each very effective against its kind of infection). New medical threats appear as a Commander progresses.
- **Resistance:** Medical advancements make the population more resistant to bacterial, viral, or fungal infection.
- Full rules: [medicine and disease](medicine.md).

### Food safeguards ([0062](../decisions/0062-no-win-audit-floors.md))
- The food guarantee includes the derelict survivors.
- Standing orders never wake passengers when food can't cover them.
- A **rationing** policy stretches food at a cost in favor and output.
- Woken passengers can return to cryo if NT-7 is available.

## The starting manifest ([0047](../decisions/0047-starting-inventory.md))

- **People:** 90 awake crew (10 per department) and 2,500 passengers in cryostasis.
- **Every kit has the same total value;** the mix is rolled from the seed, so starts differ without one being better.
- **Rolled amounts:** NT-8 20–30 kg; NT-9 1–3 kg; NT-7 for ~6–10 game years of cryo ([0049](../decisions/0049-nt7-clock-and-offline-safeguard.md)); food for ~8–12 game years of the awake crew (~250 kg per person per game year); moderate water, oxygen, nitrogen; ~20–40 Medpacs; a little structural stock and spare components; ~500–1,500 A.R.I. Credits. Everything else starts at zero.
- **When NT-7 runs out,** passengers must be woken and eat. **If food runs out too,** people slowly die, costing favor with your own people. **While you're offline, starvation can't take your people to collapse** until you've logged in and had a chance to respond.
- The manifest is one of the first screens the player sees.
- **Food guarantee:** the lowest food roll covers the opening arc without hunting ([0048](../decisions/0048-food-guarantee.md)).

## Sources

1. Planets and moons (what's there depends on their physics)
2. Asteroid belts
3. Gas giants
4. Salvage: derelicts, battle debris, lost holdings
5. Unclassified Life (harvesting Ferals)
6. Enclaves: trade-only goods
7. Plunder: materials taken from enemies defeated in war, by raid, conquest or interception ([0072](../decisions/0072-plunder-and-raids.md))
8. Nutrillium hybrids: a legendary, costly genetic source of raw Nutrillium ore ([0064](../decisions/0064-nutrillium-hybrids.md))

## Deposits

- Placed by the seed, by physics. No two galaxies match; players explore to find them.
- **Run out, then regrow** ([0073](../decisions/0073-regrowth.md)). Deposits are renewable flows; only Relic Alloy is finite. Minerals renew their **accessible face** (new seams), volatiles replenish, living things grow back, and Nutrillium ore regrows for reasons no one understands.
- **Rates by rarity** *(provisional)*: Common ~1–2 real days, Uncommon ~3–5, Rare ~1–2 weeks, Very Rare ~3–6 weeks. Volatiles are faster, minerals slower.
- **Extraction policy:** sustainable or strip. Deposits regrow fastest when partly full and slowest when stripped bare; overharvested life collapses.
- **Equipment:** higher-Mark extractors raise yield and regrowth; Deep Core Mines raise a deposit's cap; cultivation raises living resources. Re-surveying a depleted deposit finds new seams.
- **Shared and guaranteed:** an unowned deposit is one shared stock. The arrival system's repair materials and each starting region's basics have regrowth floors.
- **Residual Nutrillium ore** is always present in every system ([0022](../decisions/0022-stranding-recovery.md)).
- **Ore grade:** every Nutrillium deposit has a seeded grade (residual, poor, standard, rich) that scales how much ore refining needs. Residual is the worst ([0060](../decisions/0060-refining.md)).
- **Ownership:** anyone can mine anywhere. Mining in someone else's territory has consequences (favor with Enclaves, relationships with Commanders). **Unowned deposits** carry none.
- **Rarity:** every starting region has the basics; rare materials grow more common farther out.
- *Technical:* depletion is a stored change (amount and time); regrowth is computed lazily from it.

## Collecting

- **Early game:** the Mining and Refining department mines from the vessel.
- **Later:** structures built from materials, such as **extractors** on a controlled moon, which can be improved and replaced with better ones. See [colonies](colonies.md).
- All collection runs on timers and continues while the player is offline.

## Refining ([0060](../decisions/0060-refining.md))

- **Nutrillium** is refined by experimentation: choose refinery settings, run test batches, read the spectrum readout, and save what works as a repeatable **Process**. Variants trade yield, speed and byproducts. The A.R.I. Standard Protocols always work as a fallback (crude for NT-9).
- Good Processes need about **5 / 10 / 40 kg of standard ore per kg** of NT-7 / NT-8 / NT-9.
- **Byproducts** (NT-1 to NT-6) are stored in containment or vented.
- Refining is a timed Mining and Refining task. The vessel's onboard refinery is small and slow; Nutrillium refineries at holdings run saved Processes passively.
- **Ordinary materials** refine more simply: a timed task, a fixed ratio, and the Commander picks the branch where there's more than one product. No byproducts.

## Stockpiles

- **Capacity-limited**, kept light. Capacity grows through **milestones** (Q49).
- **Tied to places:** a stockpile is on the vessel or at a specific holding. Moving materials is the job of the **Logistics** department: vessel hauling → haulers → supply routes → logistics networks ([0068](../decisions/0068-logistics.md)). Cargo on a route is **in transit** and can be intercepted; a cut-off holding rations and declines slowly, never dying from supply failure while you're offline.
- **Raids** follow hold strength: frontier stockpiles are most at risk. The home world can be raided, but never below its protected floor, never occupied, never emptied ([0072](../decisions/0072-plunder-and-raids.md)).
- **Raids are capped** by the raiders' cargo capacity; bunkers and depot vaults shelter part of each stockpile; the same attacker must wait out a cooldown before raiding a site again; plunder shrinks steeply with the milestone gap; losses while you're offline have a daily cap.
- **Wealth attracts attacks:** large stockpiles make Hated, Hostile, and Unfriendly Enclaves within reach more likely to attack unprovoked; visible defenses deter them. A **threat readout** shows each site's attack likelihood.
- **Lost only with their holding**, and left behind as salvage anyone can recover.

## Currency and trade

- **Each Enclave has its own currency.** A.R.I. issues **A.R.I. Credits.**
- **Trades** can be material for material, currency for material, or a mix.
- **Earned** through trade, **Contracts** and **Galactic Appeals** ([0071](../decisions/0071-missions-and-contracts.md)).
- **Values are per trade partner:**
  - Prices depend on the Enclave's traits and its favor with you.
  - A currency is worth more to an Enclave that likes its issuer and less to one that dislikes it. A.R.I. Credits follow each Enclave's opinion of A.R.I.
- **Arbitrage** is allowed, but has to beat the Nutrillium cost of traveling between Enclaves.
- **Commanders trade with each other** once in contact and within comms range, unless at War ([0077](../decisions/0077-trade.md)).
- **Carrying out a trade:** currency moves instantly over comms; goods travel on Routes and can be intercepted. Delivery terms are negotiated:
  - goods for currency: payment held in **escrow** until the goods arrive; *we deliver* (seller's risk) or *you collect* (buyer's risk);
  - goods for goods: a **depot swap** at one side's depot; the traveling side carries the risk.
- **Dominion currencies:** at milestone 16 a Commander names their dominion and its currency (AI-suggested names, player's choice), and mints it from precious metals. Enclaves value it by its backing and their opinion of the issuer.
- **Tradeable:** materials, components, Nutrillium, medical supplies, currencies, artifacts, star charts, ships (not the flagship). Not people, holdings or territory.
- **Standing agreements** under a Trade treaty deliver automatically; cancel with notice.
- **Trade hubs:** common neutral stations between Enclave clusters, with offer boards, escrow and a fee.
- **Protections:** a reference value on every offer; daily gift caps for the receiver.

## Open

- **Q71** logistics stages; **Q99** recipes and structure numbers; **Q100** the colony simulation; **Q101** contract numbers; **Q102** plunder numbers; **Q103** regrowth numbers; **Q104** trade numbers. See [open questions](../open-questions.md).
