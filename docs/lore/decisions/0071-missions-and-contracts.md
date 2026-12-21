# 0071 — Missions, Contracts, Galactic Appeals and Requests

Status: Accepted
Date: 2026-12-15
Area: Design
Resolves: Q73
Amends: [0029](0029-favor-system.md), [0039](0039-currency-and-trade-value.md), [0041](0041-disease-and-medicine.md), [0063](0063-genetics.md) (their side "missions" are now Contracts; eradication missions are eradication contracts)
Related: [0030](0030-living-npc-factions.md), [0034](0034-opinions-of-commanders.md), [0057](0057-the-arrival-derelict.md), [0061](0061-no-unwinnable-states.md), [0066](0066-milestones.md), [0067](0067-hands-on-play.md), [0070](0070-colony-simulation.md)

## Context
Q73 asked how Enclaves offer missions, what kinds exist, and how rewards are set. In answering, the developer separated story content from side content: missions move the story; the side tasks are optional, mostly random, and solo.

## Decision

### Four kinds of tasks (developer's distinction)

| Kind | What it is | Who gets it |
|---|---|---|
| **Mission** | A story-spine objective every Commander experiences. Expands the story. The arrival derelict ([0057](0057-the-arrival-derelict.md)) is the only one so far; larger mission chapters come later. | Every Commander |
| **Contract** | An optional, one-off side task for a faction, for rewards and to feel part of the galaxy. Never advances the story. | Private to each Commander |
| **Galactic Appeal** | A shared crisis: a broad request for help sent across the galaxy. | Any Commander, friend or foe |
| **Request** | An ask from the Commander's own people (internal factions), tied to their needs. | The Commander's own civilization |

Earlier decisions' side "missions" (faction-specific missions in [0029](0029-favor-system.md), Enclave missions in [0039](0039-currency-and-trade-value.md), outbreak cures in [0041](0041-disease-and-medicine.md), Genetics and capture missions in [0063](0063-genetics.md)) are now **Contracts**. A.R.I.'s eradication missions are **eradication contracts**.

### 73a. Who offers Contracts
**Enclaves** and **A.R.I.** Contracts posted by Commanders for other Commanders wait for Q78.

### 73b. Where Contracts come from (developer's change)
- **Mostly needs:** generated from the faction's actual seeded state (a plague → "cure us"; a shortage → "deliver"; a Feral threat → "hunt"; a rival → "help us in this war"; a disaster → "rescue").
- **Plus random pulls from a pool of contract types**, so offers never dry up. Starting mix: about **70% needs, 30% pool** (tunable).
- Offers arrive through contact or comms range. The faction's favor tier decides which kinds it trusts the Commander with.

### 73c. Contract types
Each type uses a system the Commander already has, so the puzzle systems have uses beyond the Commander's own economy:

| Type | Example | Uses |
|---|---|---|
| Delivery | Materials, medicine, Nutrillium | Logistics, Routes |
| Medical | Cure an outbreak | Medicine |
| Genetics | Sequence a crop blight; bring a sample | Genetics |
| Survey | Chart a system; find a deposit | Surveying |
| Knowledge | Refine a Process; find a Route | Refining, fold currents |
| Hunt or capture | Dangerous Ferals | Combat, Genetics |
| Escort or defense | Guard a convoy; defend a world | Combat |
| Strike | Hit their enemy | Combat |
| Diplomacy | Mediate; carry envoys | Favor, Communications |
| Rescue | Stranded ships, disaster survivors | Travel, Medical |
| Construction | Build them a structure | Colony building |
| Recovery | Relics, derelicts | Exploration, salvage |
| Covert | Steal a sample; sabotage | Conduct; ripples if traced |

### 73d. Rewards and the counter-offer (developer's design)
- **Offered packages:** each Contract shows a short list of reward packages, **drawn at random from a pool and mapped onto what that faction actually has**: favor, its currency, materials, knowledge (Processes, Routes, Genomes, technology exchange), samples, rights (mining rights in its territory, safe passage). Example: currency and raw materials / knowledge and a genetic sample / mining rights and safe passage. Rare items (knowledge, rights) appear less often in packages.
- **The counter is always present.** The Commander proposes any combination of compensation they like.
  - A **live acceptance percentage** shows the chance the faction accepts. Asking for more lowers it; a modest or generous request raises it, and a generous offer (a "friend's discount") can **gain favor** when accepted.
  - Each faction values things differently, from its seeded traits, what it has plenty of and lacks, and its opinion of the Commander. Learning each partner's tastes is the **hands-on layer** ([0067](0067-hands-on-play.md)): a negotiation puzzle.
  - **One counter per offer.** The percentage shown is the real one, rolled once on the server with the seeded RNG.
  - **Outcomes of a refused counter, by how far it overreached:** a mild overreach is declined and the offer stays open (at its listed packages); an offensive one **withdraws the offer**; an insulting one **withdraws it and costs a little favor** (within the per-event cap).
- Reward size scales with difficulty × the faction's need × the Commander's favor with it.

### 73e. Consequences
Contracts against another faction cost favor with the target and ripple through the normal rules. Covert Contracts risk being traced. A Contract involving another Commander runs only under war rules, with all protections intact.

### 73f. Private offers and Galactic Appeals (developer's change)
- **Contracts are private.** Several Commanders can hold similar Contracts from the same Enclave at the same time; one Commander's Contract never affects another's. Contracts are a solo, single-player arc, not part of PVP.
- **Galactic Appeals** are broad requests for help sent to the whole galaxy (e.g. "The Ki'ami Dominion is suffering a massive plague and asks for help from anyone willing to respond, friend or foe").
  - They have **contribution slots** (e.g. medicine, food, ships). A Commander submits a contribution once; it never limits what any other Commander can contribute.
  - **Rewards are one-off and per Commander.** One Commander collecting a reward never reduces another's.

### 73g. Deadlines and failure
Generous deadlines, at least about 2 real days. Declining costs nothing, except a small cost for urgent pleas. Abandoning or failing costs a little favor. No Contract is needed to survive (rule 11).

### 73h. A generous cap (developer's emphasis)
About **8–12 active Contracts** to start, rising with Communications and Admin levels. The cap is set high on purpose: a Commander can overcommit, holding more than they have time for, and must decide what to let go. **Time is the real limit.**

### 73i. A.R.I. Contracts
Scale with the Commander's milestone ([0066](0066-milestones.md)). They range from mundane (survey for Nutrillium, recover a derelict's cargo) to dark (eradication, seizing an Enclave's Nutrillium, suppressing a rebellion). Declining costs a little A.R.I. favor. **Defectors get no A.R.I. Contracts**; factions hostile to A.R.I. offer Contracts against it instead.

### 73j. Requests
Internal factions make Requests tied to their needs in the colony simulation ([0070](0070-colony-simulation.md)). Meeting them raises that faction's favor. Ignoring them only has the normal effect of unmet needs.

### 73k. No story in Contracts (developer's change)
Contracts don't expand the story. The writing layer gives each one a line or two of surface flavor at most; no long histories for a passing job. Story arcs belong to Missions.

### The log (UI direction)
A UI surface lists all four kinds, **clearly distinguished**: Missions, Contracts, Galactic Appeals and Requests. Each shows **Incoming, Active and History**, and History records the **result**: completed, failed, abandoned, declined, expired, or over-negotiated (counter refused, offer withdrawn). Details come with UI design.

## Alternatives considered
- **Random offers only:** missions say nothing true about the galaxy.
- **Needs only:** offer rates can dry up for quiet Enclaves.
- **Fixed rewards:** no hands-on layer, no conduct choice.
- **Unlimited counters:** players would nudge to the edge of the percentage and remove the gamble.
- **First-come shared offers:** reward whoever is online most.
- **Story chains in Contracts:** blurs Contracts with Missions; costly AI text for passing jobs.

## Consequences
- New terms: Mission (redefined), Contract, Galactic Appeal, Request, Contract Board, Reward Package, Counter-Offer, Acceptance Chance, Contribution Slot, Eradication Contract, Log.
- Each faction gets a seeded **value model** (what it prizes and what it gives easily).
- Numbers (the needs/pool mix, reward scales, acceptance curve, overreach thresholds, deadlines, caps, decline and failure costs, appeal frequency and slots) go to Q101.
- Larger story mission chapters for all Commanders: a later discussion.
