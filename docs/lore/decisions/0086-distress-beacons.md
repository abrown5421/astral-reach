# 0086 — Distress beacons

Status: Accepted
Date: 2026-12-18
Area: Design
Resolves: Q44
Completes: [0022](0022-stranding-recovery.md) (beacon range, rescue prices, detection)
Related: [0009](0009-galaxy-lifecycle-and-encounters.md), [0012](0012-commander-communication.md), [0029](0029-favor-system.md), [0049](0049-nt7-clock-and-offline-safeguard.md), [0050](0050-losing-the-vessel.md), [0057](0057-the-arrival-derelict.md), [0059](0059-combat.md), [0061](0061-no-unwinnable-states.md), [0062](0062-no-win-audit-floors.md), [0066](0066-milestones.md), [0072](0072-plunder-and-raids.md), [0077](0077-trade.md), [0079](0079-internal-factions.md), [0080](0080-the-line-of-defection.md), [0081](0081-commander-style.md)

## Context
[0022](0022-stranding-recovery.md) gave a stranded Commander two ways back: residual ore (guaranteed, slow) and a distress beacon (faster, costly), which spacefaring Enclaves and other Commanders in range may answer. Q44 asked how far a beacon reaches, how rescue prices are set, and whether hearing one counts as detection. Comms range starts at system range ([0012](0012-commander-communication.md)).

## Decision

### Beacon range grows with milestones (44a)
**Beacon Range** is separate from comms range. Its maximum widens in stages as the Commander earns milestones ([0066](0066-milestones.md)):

| Stage | Reach |
|-------|-------|
| 1. **System** | The current system |
| 2. **Neighboring** | Systems next to it |
| 3. **Regional** | A radius of several systems |
| 4. **Sector** | The surrounding sector |
| 5. **Galactic** | Most or all of the galaxy |

- **The Commander picks the strength of each broadcast**, up to their maximum stage. A wider beacon reaches more rescuers, and more predators.
- Which milestone unlocks each stage is a number (Q112).

### Who answers (44b)
- **Spacefaring Enclaves** and **other Commanders** in range may answer.
- **A.R.I.** answers only if an A.R.I. Station is in range and the Commander's A.R.I. favor is high. Its price is an A.R.I.-style obligation: a debt in A.R.I. Credits or a larger tithe.
- **A defector's beacon in range of an A.R.I. Station always draws an A.R.I. attack.** Enforcement battalions come to the beacon. The loss limits still hold: the flagship can be disabled, never destroyed ([0050](0050-losing-the-vessel.md)), and residual ore and emergency repair remain ([0062](0062-no-win-audit-floors.md)).
- **A beacon reveals the sender's position.** Hostile NPCs and raiders in range may come.
- **No answer is guaranteed.** Residual ore is the guarantee (design rule 9).

### Rescue prices (44c)
- **NPC offers follow seeded rules:** the Nutrillium's reference value ([0077](0077-trade.md)) × a desperation markup × the sender's favor tier with the responder × the responder's seeded personality (greedy or generous).
- **Payment:** resources, currency, **debt** (repaid over time), or a **favor obligation** (a future Request owed).
- Offers arrive over hours and can be compared; the rescuer then travels under normal rules.
- An unpaid debt costs favor with the lender; it never takes anything below the floors.
- **Commanders answer through the trade system** ([0077](0077-trade.md)): rescue for a price, rescue for free (within gift caps), or ignore. The sender can always refuse and mine residual ore.

### Detection (44d)
- **Hearing a beacon is Detection of the sender** (who and where). The hearer may answer (First Contact), observe, or ignore.
- It's one-way: the sender learns nothing of a hearer who doesn't answer.

### False beacons (44e)
- **A Commander may send a False Beacon** without being in distress, to lure and trap NPC factions, A.R.I., or other Commanders.
- **Heavy costs** once it's traced (always, when responders are attacked; otherwise by chance):
  - a heavy favor loss with the victims, rippling to everyone who learns of it ([0029](0029-favor-system.md));
  - Conduct moves toward Tyrannical ([0081](0081-commander-style.md));
  - **Beacon Distrust:** for a long time, the Commander's beacons, even genuine ones, draw fewer and costlier answers.
  - It isn't an Atrocity.
- **The existing rules still apply to the ambush:**
  - Trapping A.R.I. forces is attacking them: a Defining Act, so defection ([0080](0080-the-line-of-defection.md)).
  - Against another Commander, the trap can only spring if the two are already at **War**; the declaration delay can't be bypassed ([0009](0009-galaxy-lifecycle-and-encounters.md)). Plunder limits by milestone gap still apply ([0072](0072-plunder-and-raids.md)).
  - Against an Enclave, it's an unprovoked attack under the normal rules, breaking any treaty.
- A beacon broadcasts until cancelled or the sender is rescued.

### Your own stranded ships (44f)
- **Any stranded ship can send a beacon**, not only the flagship.
- Each ship has a standing order: **Broadcast when stranded** (the default) or **Stay silent**. A broadcast invites rescue and alerts enemies in range; silence hides the ship but brings no outside help.
- **A stranded ship is urgent:** its supplies run down on a timer while enemies may close in. If NT-7 is aboard, the crew can enter cryostasis to stretch the window, but the ship can't defend itself.
- **Ways out:** send one of your own ships, pay a responder, or have the crew mine residual ore if the ship is equipped for it. A standing order can dispatch the nearest capable ship automatically while the Commander is offline.
- **Leaving a crew to die costs favor** with the factions that care, scaled by crew size and by whether a rescue was feasible: the Crew and the Remembrance always; Frontier for frontier ships; the Guard for military ships ([0079](0079-internal-factions.md)). A rescue attempted and failed costs little.
- **Offline:** losses while the Commander is away and couldn't act count as misfortune, not abandonment. Favor losses stay within the absence floor ([0049](0049-nt7-clock-and-offline-safeguard.md)) and the one-tier-per-event limit ([0062](0062-no-win-audit-floors.md)).

## Consequences
- Beacons scale with progress: early beacons reach few, late ones can reach the galaxy, at matching exposure.
- Beacons become a tool as well as a lifeline, with deception paid for in trust and Conduct.
- Stranded ships add urgency without ever trapping the player: the flagship's floors and residual ore stay in place (design rule 11).
- New numbers question **Q112**: which milestone unlocks each beacon stage and its reach, the A.R.I. favor needed for rescue, the desperation markup, debt terms, predator response odds, offer timing, False Beacon tracing odds and costs, Beacon Distrust length, stranded ship supply timers, the cryostasis extension, abandonment costs.
