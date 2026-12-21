# 0068 — Logistics and fold currents

Status: Accepted
Date: 2026-12-15
Area: Design + Lore
Resolves: Q71
Amends: [0017](0017-travel-and-jump-drive.md) (the jump cost table becomes a ceiling), [0066](0066-milestones.md) (haulers at Landfall)
Related: [0022](0022-stranding-recovery.md), [0038](0038-resources-and-materials.md), [0040](0040-food-medicine-logistics.md), [0046](0046-logistics-timing-and-alien-nutrition.md), [0059](0059-combat.md), [0060](0060-refining.md), [0062](0062-no-win-audit-floors.md), [0067](0067-hands-on-play.md)

## Context
Logistics joins at founding ([0046](0046-logistics-timing-and-alien-nutrition.md)); stockpiles are tied to places ([0038](0038-resources-and-materials.md)). Q71 asked for its stages. Under [0067](0067-hands-on-play.md), Logistics also needs a hands-on layer: the puzzle is in designing routes, not running them.

## Decision

### 71a. Stages, tied to milestones
1. **Vessel hauling** (from the start): the flagship's cargo hold.
2. **Haulers** (Landfall): small cargo ships built at the home world, making one-off runs within the home system. The shipyard (milestone 7) later builds large ships and warships.
3. **Supply routes** (Outpost, milestone 6): repeating routes the Commander designs and saves as **Routes**, run by Logistics.
4. **Logistics networks** (milestone 14): hubs, **stock rules** ("keep this holding at 200 t of food or more") and automatic balancing, including long-range NT-9 freight.

### 71b. Fold currents (the hands-on layer)
- **Lore:** NT-9 works by coupling to the quantum vacuum, and the geometry of spacetime isn't uniform. Each galaxy has a seeded, hidden **current landscape**: some paths fold cheaper than others.
- **Baseline: A.R.I. Standard Navigation** flies direct at exactly the published jump and fuel tables. **No route is ever worse than the tables**: the tables become a ceiling, and the stranding math and floors ([0022](0022-stranding-recovery.md), [0062](0062-no-win-audit-floors.md)) stay intact.
- **Discovery:** send **probes** or test runs and get readouts of the current along a leg; plot waypoints and see a **dry-run projection** of NT-9 cost, time and risk; adjust; save the best as a **Route**.
- **Routes are tradeable knowledge** and survive succession. **They apply to all jumps**, including the flagship's: a good explorer flies cheaper.
- A.R.I. gives its captains only Standard Navigation. Better paths are knowledge it keeps to itself, like refining.
- **In-system version:** gravity assists and transfer windows lower NT-8 costs below the NT-8 table the same way, in a smaller puzzle.

### 71c. Risk and escorts
Each Route has **exposure**, from the territory it crosses and from Ferals and hostile Enclaves. Raid odds follow exposure. Escorts and convoy doctrine can be assigned; fights use the normal combat engine ([0059](0059-combat.md)); plunder rules come with Q74. Safe versus cheap is a real trade-off.

### 71d. Cargo in transit
Cargo on a route is a stockpile marked **in transit**, resolved by lazy timers. It can be intercepted, and is lost only if its convoy loses a battle.

### 71e. Running routes, and offline safety
- Stock rules and priorities run through standing orders.
- A cut-off holding **rations and slowly declines**; supply failure alone never kills it while the Commander is offline. The home world is covered by its protected floor ([0065](0065-the-home-world.md)). (Rule 11.)
- Failures show clearly in the log (e.g. "Route Kepler-3 missed 2 deliveries: raided").

### 71f. Trade endpoints
A Route can end at an Enclave trade partner, or later at another Commander. Trade itself is settled in Q28 and Q78.

## Alternatives considered
- **Fixed travel costs everywhere:** leaves logistics as pure waiting, against [0067](0067-hands-on-play.md).
- **Discovered paths that can also be worse than the tables:** would break the stranding guarantees.
- **Fold currents for freight only:** physically inconsistent; the same spacetime carries every ship.

## Consequences
- Generator: a seeded current landscape per galaxy, which can only lower costs below the tables.
- Solvability: the tables stay the worst case, so existing stranding and floor tests still hold.
- New terms: Fold Currents, Current Landscape, A.R.I. Standard Navigation, Probe, Route, Dry-Run Projection, Hauler, Supply Route, Logistics Network, Stock Rule, In Transit, Exposure.
- Numbers (current strength and spread, probe cost and readout detail, hauler capacity and build cost, raid odds per exposure, ration decline rates) go to Q97.
