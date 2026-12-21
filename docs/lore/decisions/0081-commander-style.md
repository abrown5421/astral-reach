# 0081 — Commander style: conduct, pursuit and reputation

Status: Accepted
Date: 2026-12-18
Area: Design + Lore
Resolves: Q48
Completes: [0025](0025-story-spine-and-milestones.md) (how "what kind of Commander" shows up in play), [0019](0019-commander-death-and-successors.md) (how successor choice relates to style)
Related: [0026](0026-ari-alignment-and-player-freedom.md), [0029](0029-favor-system.md), [0032](0032-life-layers-and-enclaves.md), [0035](0035-ai-characterization.md), [0059](0059-combat.md), [0063](0063-genetics.md), [0066](0066-milestones.md), [0071](0071-missions-and-contracts.md), [0072](0072-plunder-and-raids.md), [0077](0077-trade.md), [0079](0079-internal-factions.md), [0080](0080-the-line-of-defection.md)

## Context
[0025](0025-story-spine-and-milestones.md) lets the player choose what kind of Commander to be, and [A.R.I. alignment](../mechanics/ari-alignment.md) split style into three axes: A.R.I. stance, conduct and pursuit. Q48 asked whether these are tracked values with effects or only the sum of choices, and how they relate to successor focus ([0019](0019-commander-death-and-successors.md)).

## Decision

### Tracked, with modest effects (48a)
- Style is tracked from a ledger of the Commander's acts, so every shift has a visible cause. It shows publicly as a **Reputation**.
- Effects are modest and each style trades one advantage for another; none is strictly better (design rule 10).
- **A.R.I. stance** needs no new value: it's A.R.I. favor plus Pledge or defection state ([0080](0080-the-line-of-defection.md)).

### Conduct: five bands (48b)
**Conduct** is one value read in five bands, in this order:

| Band | Character | Benefits | Drawbacks |
|------|-----------|----------|-----------|
| **Diplomatic** | Harmony, mutual face-saving, long-term relationships | Warm first contacts; better long-term treaties (alliances, standing agreements); favor fades more slowly; the Colonists and the Remembrance approve slightly | Demands carry less weight; NPCs see a softer target (raid odds up); the Guard disapproves slightly |
| **Transactional** | Favors, leverage and clear terms, little sentiment | Seen as a reliable broker: slightly better trade deals, mercenary and aid prices, and short-term agreements; settling minor disputes by payment costs less; the Exchange and the Guilds approve slightly | First contacts strictly neutral; goodwill fades faster without ongoing exchanges; breaking a deal costs favor more sharply |
| **Pragmatic** | What works, under real constraints | No standing bonuses or penalties. Each act is judged on its own, with no reputation multiplier, so one harsh or kind act neither stains nor gilds you | None standing |
| **Authoritarian** | Centralized control, compliance by decree | Projects order: NPCs test and casually raid you less; demands carry a bit more weight; the Guard approves slightly | Small Enclave favor hit at first contact; Colonist and Remembrance unrest creeps up slowly; treaties need slightly steeper concessions |
| **Tyrannical** | Fear, caprice, unchecked coercion | Feared: demands and surrender offers accepted more often; NPC raids much rarer; the Guard approves | Enclave favor starts lower; Colonist and Remembrance unrest rises quickly; treaties cost more |

- **What moves it:**
  - **Toward Tyrannical:** Atrocities, suppression, purges, refusing surrenders, breaking treaties, raiding much weaker targets, coercive demands.
  - **Toward Diplomatic:** honoring treaties, accepting surrenders, mercy, gifts, coexisting with pre-spacefaring peoples.
  - **Toward Transactional:** many deals, paid settlements and Contracts kept to the letter, with few gifts.
  - **Toward Authoritarian:** decrees, martial order, suppression short of terror.
- Conduct slowly drifts back toward Pragmatic, more slowly than favor fades.
- Internal faction effects add to the faction drivers in [0079](0079-internal-factions.md); they never bypass its safeguards.

### Pursuit (48c)
- **Pursuit** is a descriptive label (exploration, expansion, war, trade, civic, …) taken from where the Commander's effort goes, mainly the milestone paths ([0066](0066-milestones.md)).
- It has no stat effects, so no pursuit is strictly better. It weights the successor bank, feeds characterization, and appears in the Reputation.

### Who sees it (48d)
- **Reputation is public**, shown on contact: the conduct band, the pursuit label, and whether the Commander is Pledged or a Defector. Exact A.R.I. favor stays private.
- Enclaves learn of acts through the normal ripples, so a distant Enclave may not have heard yet.

### Succession (48e)
- Successor candidates carry their own **conduct leaning** and lean toward the civilization's style: a tyrannical regime produces hard-liners.
- **At least one of the three candidates always differs** by at least one band, so a player can always change course (design rule 11).
- **Choosing a successor moves Conduct toward that successor's leaning**, by a share of the gap. Picking someone harsher than the current Conduct moves it toward Tyrannical; someone gentler moves it toward Diplomatic; someone like the current Conduct changes little. The civilization's reputation outlasts any one Commander, but each Commander reshapes it.
- **Each Commander earns an Epithet** ("the Merciful", "the Iron"): the seed decides it from the record, AI writes it ([0035](0035-ai-characterization.md)). It's entered in the galaxy's history.

### Atrocities (48f)
- Atrocities are **recorded permanently**, by name, in the galaxy's history.
- Their weight on Conduct is heavy and fades very slowly, but it does fade: no permanent trap.
- Victimized Enclaves keep a long grudge through normal favor.

## Consequences
- Every conduct choice already in canon (surrender offers, covert missions, eradication Contracts, suppression, purges, raids) feeds one Conduct value with public effects.
- The five bands give two softer and two harder flavors around a neutral center; each has a cost.
- New numbers question **Q107**: band boundaries, act weights, drift rate, effect sizes, Atrocity fade, how strongly candidates lean, the share of the gap moved at succession.
