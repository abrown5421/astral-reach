# 0077 — Trade between Commanders, and how trades are carried out

Status: Accepted
Date: 2026-12-17
Area: Design + Lore
Resolves: Q78, Q28
Amends: [0039](0039-currency-and-trade-value.md) (Commanders may issue currency), [0066](0066-milestones.md) (milestone 16 unlocks)
Related: [0005](0005-shared-galaxy-pve.md), [0012](0012-commander-communication.md), [0034](0034-opinions-of-commanders.md), [0035](0035-ai-characterization.md), [0067](0067-hands-on-play.md), [0068](0068-logistics.md), [0070](0070-colony-simulation.md), [0071](0071-missions-and-contracts.md), [0072](0072-plunder-and-raids.md)

## Context
[0039](0039-currency-and-trade-value.md) set Enclave currencies and per-partner values. Still open: whether Commanders trade with each other and in what currency (Q78), and how any trade is physically carried out (Q28). Trade has to respect shared-galaxy rules 4 (the rules resolve conflict), 5 (no preying on new players) and 6 (no pay-to-win).

## Decision

### 78a. Who can trade
Any two Commanders who have **made contact** and are within **comms range** of each other ([0012](0012-commander-communication.md)), unless they are at **War**. Trade hubs (78g) are a second way in.

### 78b. How a trade is carried out (Enclaves and Commanders alike)
- **Currency moves over comms, instantly. Goods move physically** on Routes, take logistics time and can be intercepted ([0068](0068-logistics.md)).
- **Delivery terms are part of the negotiation.**
- **Goods for currency:** the payment is held in **escrow** and released when the goods arrive; if the shipment is lost, the payment returns to the buyer. Terms:
  - **we deliver:** the seller ships and carries the risk;
  - **you collect:** the buyer's haulers pick up at the seller's depot and the buyer carries the risk.
- **Goods for goods:** the swap happens at **one side's depot**, chosen in the negotiation:
  - **at their depot:** you deliver your goods to their depot, hand them over and pick up theirs;
  - **at your depot:** they deliver to your depot, and you hand over your goods there.
  The swap is instant once the traveling side's cargo arrives. The traveling side carries the risk both ways. If it doesn't arrive by the deadline, the trade lapses and nothing changes hands.
- **Nobody ever gives something up without receiving the other side**, unless they choose to give a gift.

### 78c. Dominions and Commander currencies
At **milestone 16, Regional Power**, the Commander:
- **names their dominion**: the name of their civilization as a political power (e.g. "Astral Empire");
- **names their currency** (e.g. "Astral Credits", or something invented like "greeyars");
- unlocks the **Mint**, which turns precious metals (Native Gold, Native Silver, Platinum-Group Ore) into their currency. The metal cost caps how much can be issued.

The AI writing layer **suggests** currency names from the dominion name, with template suggestions as the fallback ([0035](0035-ai-characterization.md)). The player chooses or types their own. Names are player text: filtered, sanitized before any prompt, reportable, and unique within a galaxy.

Value: Enclaves value a Commander currency by its metal backing, adjusted by their **opinion of the issuer** (the same rule as A.R.I. Credits). Between Commanders it's worth whatever they agree. A Commander's own colonies still share supplies without currency ([0070](0070-colony-simulation.md)).

### 78d. What can be traded
- **Yes:** raw and refined materials, components, Nutrillium (ore and NT grades), medical supplies, currencies, **artifacts** (Processes, Routes, Layouts, Genome designs, terraforming plans), **star charts**, and ships other than the flagship. Artifacts and charts are knowledge: the seller keeps a copy.
- **No:** people, holdings and territory.

### 78e. Making an offer
An offer, then **counter-offers back and forth without limit** between Commanders. Enclaves keep their one-counter rule ([0071](0071-missions-and-contracts.md)). Offers expire after about **2 days** without action. Chat runs alongside, but only an accepted offer is binding. Accepting a trade shifts factions' opinions as in [0034](0034-opinions-of-commanders.md).

### 78f. Standing agreements
A **Trade treaty** allows **standing agreements** (e.g. 200 Water Ice a day for 20 Iron), delivered automatically by supply routes or logistics networks, continuing while either side is offline. Either side cancels with about **1 day's notice**. A cut-off delivery pauses the agreement; it isn't a default.

### 78g. Trade hubs
- **Neutral stations**, each run by a consortium of the Enclaves around it, placed by the generator in the **middle ground between several Enclaves**.
- **Common:** about one wherever several Enclaves cluster, so that every Commander can reach at least one by the Sector stage.
- Each hub has an **offer board**: Commanders within comms range of it post and fill offers. The hub holds the escrow, and the swap happens at the hub (each side delivers there and collects there).
- The hub takes a **fee** in a consortium currency; your favor with the consortium Enclaves sets it.
- Posts show the Commander's name. Seeing another Commander's post counts as a **trace** of them.

### 78h. Protections
- **Scams:** impossible by escrow and depot swaps (78b).
- **Fleecing:** every offer shows a **reference value**: what the goods are worth to the nearest Enclaves.
- **Funneling to alt accounts, and real-money trading:** gifts and lopsided trades are allowed but **capped per day for the receiver**, scaled to their milestone. The terms of service ban multi-accounting and real-money trading.
- **Visibility:** trade terms are private; shipments and hub posts are public (shared-galaxy rule 2).

### 78i. Hands-on layer
No new puzzle type ([0067](0067-hands-on-play.md)): the Enclave value-model negotiation, arbitrage, real negotiation between players, and choosing delivery terms, Routes and escorts, guided by logistics readouts.

## Alternatives considered
- **Instant transfers:** ignore logistics and distance.
- **Trust-based delivery** (each side ships and hopes): allows scams, against rule 4.
- **No Commander currency:** simpler, but loses texture and a use for precious metals.
- **Unbacked currency:** endless printing would buy anything from friendly Enclaves.
- **Rare trade hubs:** trade between Commanders would hardly happen, since meeting is rare.
- **Trading holdings or people:** too easy to abuse, and people aren't goods.

## Consequences
- Generator: trade hub placement between Enclave clusters, with a reachability check.
- Sim: offers, escrow, depot swaps, standing agreements, gift caps, the Mint.
- API: AI suggestions for currency names, with template fallback and name filtering.
- New terms: Dominion, Dominion Currency, Mint, Escrow, Delivery Terms, Depot Swap, Standing Agreement, Trade Hub, Offer Board, Reference Value, Gift Cap.
- Numbers (expiry, notice, hub density and fees, gift caps, Mint ratios, reference value method) go to Q104.
