# Travel

Status: Canon (numbers provisional)
Decisions: [0016](../decisions/0016-nutrillium-and-travel.md), [0017](../decisions/0017-travel-and-jump-drive.md), [0068](../decisions/0068-logistics.md)
Lore: [Nutrillium](../story/nutrillium.md)

## Two kinds of travel

| | In-system travel | Interstellar travel |
|---|---|---|
| Resource | **NT-8** (fuel, ~75% light speed) | **NT-9** (shortens distance through spacetime) |
| Scope | Within one system: moon to planet, planet to planet, out to the edge of the system | Between systems and across sectors |
| Equipment | Ship drive | **Jump drive** |

## NT-9 cost per jump

| Jump distance | NT-9 required |
|---------------|---------------|
| 1–5 light years | 0.5 kg |
| 5–15 light years | 1 kg |
| 15–30 light years | 2 kg |
| 30–50 light years | 4 kg |
| 50–100 light years | 8 kg |
| 100–250 light years | 20 kg |
| 250–500 light years | 50 kg |
| 500–1,000 light years | 125 kg |

Notes:
- Chaining short jumps costs a bit less than one long jump. For example, 1,000 light years in 5-light-year hops costs ~100 kg instead of 125 kg, but takes many more jumps. Long jumps are a convenience at a premium.
- The maximum single-jump distance is 1,000 light years unless the table is extended. How big a galaxy is relative to this is part of Q15 tuning.
- **A jump takes 1–3 real minutes** in total, scaled by distance; the cost is NT-9, not waiting. A jump can be cancelled before it fires ([0101](../decisions/0101-finishing-the-tickets-and-defaults.md)).

## NT-8 cost per trip *(proposed; numbers to be confirmed)*

| Trip distance | Typical trip | NT-8 required |
|---------------|--------------|---------------|
| Under 0.01 AU | Planet to its own moon | 0.5 kg |
| 0.01–1 AU | Between neighboring inner planets | 1 kg |
| 1–5 AU | Inner system to the gas giants | 2 kg |
| 5–15 AU | Across the middle system | 4 kg |
| 15–40 AU | To the outer planets | 8 kg |
| 40–100 AU | To the edge of the system | 20 kg |

At 0.75c, even a 100 AU trip takes under a game day (seconds to minutes in real time), so in-system travel time is short. NT-8 is limited by cost, not time.

## Fold currents ([0068](../decisions/0068-logistics.md))

- Both cost tables above are **A.R.I. Standard Navigation**: flying direct. They're the **ceiling**; no route ever costs more.
- Spacetime isn't uniform. Each galaxy has a seeded, hidden **current landscape** where some paths fold cheaper. Probes and test runs read the current along a leg; a dry-run projection shows a planned route's NT-9 cost, time and risk.
- The best plan is saved as a **Route**: tradeable, kept through succession, and used by every ship, the flagship included.
- In-system, gravity assists and transfer windows lower NT-8 costs the same way.

## The broken jump drive

- The expedition vessel **arrives with a broken jump drive.** The Commander is confined to the arrival system at first.
- Repairing the jump drive is the **opening arc** and the first real challenge. See [opening arc](opening-arc.md).
- Repair happens in **stages**, each extending the maximum jump range: 15 → 50 → 250 → 1,000 ly ([0056](../decisions/0056-jump-drive-repair.md)).
- The game starts small (one system) before opening up interstellar space.
- If the arrival system has a habitable world, the Commander may found their home world before the repair ([0020](../decisions/0020-early-founding.md)).

## Starting supply

The vessel arrives with **dwindled** reserves:

| Resource | Starting amount | What it buys |
|----------|-----------------|--------------|
| NT-8 | 20.00–30.00 kg, random | A handful of trips around the arrival system |
| NT-9 | 1.00–3.00 kg, random | Once the drive is fixed: two to six short jumps (1–5 ly) |

Amounts are rolled from the seed to two decimal places, e.g. 27.29 kg NT-8 and 1.82 kg NT-9 ([0036](../decisions/0036-quick-resolutions-batch-1.md)). Both cost tables are confirmed.

The Commander should feel from the start that supply is scarce and has to be spent carefully.

## Stranding

- Reckless use of Nutrillium **can** strand a Commander: for example, jumping somewhere with no Nutrillium and too little NT-9 left to jump back.
- Stranding is **never permanent**. There are two ways back ([0022](../decisions/0022-stranding-recovery.md)):
  1. **Residual ore:** every system has a little Nutrillium ore. Mining and refining it is slow (real days), but it always yields enough NT-9 for one short jump.
  2. **Distress beacon:** spacefaring Enclaves in range may answer with Nutrillium, for a steep price. Other Commanders in range may hear it too.
- **Beacons** ([0086](../decisions/0086-distress-beacons.md)):
  - **Beacon Range** grows with milestones in five stages: System, Neighboring, Regional, Sector, Galactic. The Commander picks each broadcast's strength up to their maximum; wider reaches more rescuers and more predators, since a beacon reveals your position.
  - **Answers:** Enclaves and Commanders in range; A.R.I. only with high A.R.I. favor and a Station in range. A defector's beacon near a Station always draws an A.R.I. attack. No answer is guaranteed.
  - **Prices:** reference value × desperation × favor tier × the responder's personality; paid in resources, currency, debt, or a favor obligation. Commanders answer through trade.
  - **Detection:** hearing a beacon detects the sender, one way.
  - **False Beacons** can lure and trap: heavy favor losses once traced, Conduct toward Tyrannical, and long **Beacon Distrust**. Ambushing a Commander needs an existing War; trapping A.R.I. forces is defection.
  - **Any stranded ship** can broadcast (standing order: broadcast or stay silent). Its supplies run on a timer; NT-7 cryostasis stretches it. Leaving a crew to die costs favor with the Crew, the Remembrance, and Frontier or the Guard as fits; offline misfortune stays within the absence floor.
- **Floors** ([0062](../decisions/0062-no-win-audit-floors.md)):
  - **Conventional thrusters:** the vessel can always crawl to any body in its system without NT-8, very slowly (about 1–3 real days across the system). NT-8 buys speed, not access.
  - **Residual ore regrows** back to its guaranteed minimum over about 1–2 real days. The guarantee is sized for residual-grade ore through the crude A.R.I. NT-9 protocol (roughly 180 kg of ore for a 0.5 kg jump).
  - **Emergency repair:** a disabled vessel can always restore minimal function with time alone (about 6–12 h of Engineering).
- Stranding matters most before founding. After founding, a stranded fleet is a setback, not the end.
