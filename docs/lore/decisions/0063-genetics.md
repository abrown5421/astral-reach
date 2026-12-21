# 0063 — Genetics: the department, hybrids, and engineered pathogens

Status: Accepted, extended by [0064](0064-nutrillium-hybrids.md), amended by [0071](0071-missions-and-contracts.md), [0078](0078-puzzle-layers.md)
Date: 2026-12-14
Area: Design + Lore
Resolves: Q93
Amends: [0042](0042-medical-numbers.md) (80h: "no deliberate bioweapons" is replaced, with the developer's approval)
Builds on: [0032](0032-life-layers-and-enclaves.md), [0041](0041-disease-and-medicine.md), [0045](0045-ship-to-civilization.md), [0046](0046-logistics-timing-and-alien-nutrition.md), [0059](0059-combat.md), [0061](0061-no-unwinnable-states.md), [0062](0062-no-win-audit-floors.md)
Related: [0014](0014-founding-the-home-world.md), [0026](0026-ari-alignment-and-player-freedom.md), [0027](0027-ari-presence-and-defection.md), [0029](0029-favor-system.md), [0060](0060-refining.md)

## Context

The developer proposed a genetics department that sequences alien life and can make hybrids of ULs and Enclave species, as a late-game pursuit. To keep it from being a niche weapons lab, it also becomes the home of the game's biology. The developer then extended it to engineered pathogens, as a deliberately dark path with heavy costs.

## Decision

### 93a: the department and its unlock
- A twelfth department, **Genetics**, unlocks at a **milestone after founding** and switches on when the first genetic sample is collected after that milestone (a department exists once it has work, [0045](0045-ship-to-civilization.md)).
- Until then, Science and Medical handle basic biology as before. Its crew comes from passengers trained for it.

### 93b: what it takes over

| Work | Before Genetics | After |
|------|-----------------|-------|
| Sequencing species (exact biochemical similarity, toxicity, traits) | Science, at survey level | **Genetics** |
| Researching treatments and resistance levels | Medical and Science | **Genetics leads, Medical supports**; Medical still makes supplies |
| Engineering crops for alien worlds | n/a | **Genetics**, supporting Farming |
| Adapting colonists to harsh worlds (gene therapy) | n/a | **Genetics** |
| Hybrids and engineered pathogens | n/a | **Genetics** |

### 93c: samples (developer's change)
- A **Genetic Sample** is a stockpiled item, one per species. **Samples can be collected and stockpiled before Genetics unlocks**, at the cost of storage space: an early bet on the future.
- Sources: ground surveys and hunting (ULs); **capture missions** against dangerous ULs (a ground battle that risks crew); Enclave trade, gifts (needs high favor) and mission rewards; or taking samples **without consent** (covertly or from battle casualties), a large favor hit if discovered. Pathogen samples come from outbreaks.

### 93d: sequencing
A timed task that turns a sample into a **Genome**: knowledge held by the civilization, kept through succession, tradeable later (like a refining Process). It reveals the species' traits, including mechanical ones.

### 93e: making a hybrid
- Choose **two parent Genomes**, then pick traits from each within a **stability budget**. More biochemically similar parents give a bigger budget; each trait spends some of it; department level raises it.
- A growing period (real days) ends with a seeded outcome that may include flaws.

### 93f: what hybrids are for (developer's list)
1. **Combat** units (Feral-like: ferocious, high integrity).
2. **Guardians** that strengthen a holding's defenses.
3. **Livestock, working species, and crop protection.**
4. **Industry and resource extraction** (a living alternative to extractors, Q72).
5. **Terraforming** (ties to the home world and terraforming, Q10, [0014](0014-founding-the-home-world.md)).
6. **Medical and bio-enhancement.**

### 93g: control and instability
- Hybrids have **Obedience**. They follow doctrine loosely, fight on instinct, and never surrender. If their cohesion breaks in battle, they can **go feral** and attack anyone nearby.
- **Containment escapes** have a chance each period, set by stability and the containment structure. An escaped hybrid becomes a local UL population on that body; hunting it down is costly, and it can never take a holding.

### 93h: reactions
- **Enclaves** react by personality. Using a species' genes **without consent** costs heavy favor with that Enclave, rippling to its allies. With consent, some tolerate it and some value it.
- **Your own people** are split: a conduct choice (Q63, Q48).
- **A.R.I.** doesn't care, unless hybrids threaten its Nutrillium operations.

### 93i: use it or release it (developer's change)
- A hybrid species has exactly **two fates**: **put it to work** (and live with the cost of its disobedience) or **release it** as a wild UL (and live with the costs of that). There's no other way to dispose of it. Release is always available, so an unreliable species never traps the player (rule 11).
- A released hybrid becomes a **wild UL population** anyone can meet: a lasting, public change. It belongs to nobody.
- **Releasing into another civilization's territory is a hostile act**, allowed only in war (with the declaration delay), and **never inside the territory of a Commander still in their protected period**.

### 93j: trade and diplomacy
Samples and Genomes are tradeable. Enclave missions ("sequence the blight on our crops", "cure our plague") earn favor. **Story hook:** ancient DNA from ruins, used to bring back extinct species.

### 93l: humans
**Gene therapy to adapt colonists**: yes, easing the penalties of harsh worlds. **Human–alien hybrids**: no, for now; humans stay the only humans ([0032](0032-life-layers-and-enclaves.md)). A possible later story arc.

### 93m: naming
The player names each hybrid strain (sanitized); the writing layer describes it from its traits.

### 93k: engineered pathogens (replaces 0042's 80h ban)
- **k1. Engineering:** a pathogen sample plus the target species' Genome. Genetics tunes the pathogen toward the target.
- **Cost scales with power (developer's change).** Cheap pathogens are weak and ineffective. A deadly, effective one costs a great deal: rare materials, biological ingredients, time, and department level. **The fallout after release is costly too.**
- **k2. Blowback:** the more biochemically similar the target is to humans, the higher the chance the pathogen **jumps to your own population**. (Any pathogen aimed at a Commander's people is aimed at humans, so it carries the highest blowback risk.)
- **k3. Delivery:** a covert operation (Tactical with Communications) or use in battle. **Only in war**, with the declaration delay; **never against a Commander in their protected period.** The same rules apply against every faction (shared-galaxy rule 7).
- **k4. Getting traced:** every use has a chance to be traced. If traced: a huge favor loss with the victim, plus an **Atrocity** that ripples to everyone who learns of it.
- **k5. Favor costs even if not traced:** favor falls inside your own regime among the factions that object (Q63), and with the Enclave whose sample you used, **even if they gave it freely**, once they learn of it.
- **k6. Floors and extermination (developer's change):**
  - Victims can always research a cure; the matching treatment still cures at any level.
  - The offline cap stays: **no outbreak rises above Serious while its victim is offline** ([0062](0062-no-win-audit-floors.md)).
  - **NPC species can be exterminated.** It's **very difficult**, and doing it adds a **second Atrocity**, rippling to everyone who learns of it.
  - **A Commander can never be eradicated.** Pathogens can infect a Commander's people, but never wipe them out or take a home world (shared-galaxy rule 8).
- **k7. A.R.I. eradication missions:**
  - A.R.I. offers Commanders missions to engineer pathogens against species that stand between it and Nutrillium. Each mission sets a target: **reduce the species' population by X%** so A.R.I. can complete its mining.
  - **Reward:** A.R.I. Credits, A.R.I. favor, and a **modest** amount of Nutrillium, small next to what A.R.I. takes from the species. All the costs above still apply.
  - Missions are **uniform across Commanders** (every Commander can face the same kind of offer), each targeting a procedurally generated civilization.
  - This is the theme in its purest form: A.R.I. values Nutrillium above any life, and invites the Commander to become what A.R.I. is. Declining is a choice too.

## Consequences
- **Enclaves can go extinct.** An exterminated species is a permanent, public change to the galaxy; it leaves ruins and remains (and ancient DNA, 93j).
- New terms: Genetics, Genetic Sample, Genome, Hybrid, Stability Budget, Obedience, Release, Gene Therapy, Engineered Pathogen, Blowback, Atrocity, Eradication Mission.
- Genetics needs structures (lab, containment, growing facilities), recipes (Q72), and numbers (Q94).
