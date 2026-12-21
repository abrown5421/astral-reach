# 0032 — Six layers of life, and Enclaves

Status: Accepted, completed by [0085](0085-uplift.md) (uplift details)
Date: 2026-12-11
Area: Design + Lore
Amends: [0018](0018-nutrillium-ore-and-refining.md) (who knows Nutrillium), [0027](0027-ari-presence-and-defection.md) (how supporting A.R.I. affects alien favor), [0028](0028-factions-and-unified-favor.md) (meaning of "faction")

## Context
Open question Q20: what kinds of NPC civilizations exist. The developer refined the draft life model from four layers to six and answered the sub-questions.

## Decision

### Six layers of life

**Non-intelligent life (biological and ecological):**
1. **Organism:** the individual living entity. Base stats, anatomy, genetics, immediate survival behavior (eat, flee, sleep).
2. **Species:** the biological classification. Shared traits, breeding compatibility, life cycles, inherent abilities.
3. **Population:** a local group of one species in a specific environment. Pack behavior, territory, food chains, competition for resources.

**Intelligent life (sociological and political): Enclaves.** Once a population crosses into sapience (self-awareness, abstract thought, tool and language use), it organizes in three further layers:

4. **Culture:** shared identity, language, traditions, values. Several populations of a species can share a culture, or one species can split into several cultures.
5. **Civilization:** organized infrastructure, governance, technology, and permanent territory. The macro-level state, empire, or interstellar polity. Often includes several cultures.
6. **Faction:** ideological, political, military, or economic sub-groups operating within or across civilizations: guilds, rebel cells, corporations, religious orders, political parties. Factions drive active gameplay conflict.

### Enclaves
- **"Enclave" is the in-world name for intelligent alien life.** When a species becomes intelligent, it forms an Enclave.
- Every Enclave is one of three types:

| Type | Description | Nutrillium knowledge | Role |
|------|-------------|----------------------|------|
| **Pre-spacefaring** | Hasn't left its planet | None | Protect, uplift, exploit, or ignore: a moral choice that affects favor |
| **Local Spacefarer** | Holds one or a few systems | **NT-8** at minimum | Early neighbors: trade partners, rivals, first real diplomacy |
| **Interstellar Power** | Empire spanning sectors | **NT-8 and NT-9** | Major players: big wars, big alliances |

### Wildlife (non-intelligent, non-civilized life)
- Space fauna, swarms, rogue machines, and other non-intelligent life.
- **Not a faction. No favor.**
- Each kind has a **disposition**: **Hostile** (attacks on sight), **Neutral** (attacks when provoked), or **Friendly** (pacifistic).

### Humans
- **The only humans in the galaxy are A.R.I., each Commander with their crew and passengers (their civilization), and the other Commanders.** There are no other humans.
- **All other life, intelligent or not, is alien.**

### How common life is
- **Life is common.** A galaxy holds **thousands of species**, from non-intelligent to intelligent, from hostile to friendly. It should feel vast, wide-ranging, and somewhat crowded.
- **Every start is different.** An arrival system may or may not have life; that life may or may not be intelligent. Whether life helps, avoids, or hinders the Commander should feel random.
- **Generation must never produce:**
  - a galaxy with no intelligent life;
  - a galaxy with only hostile life, or only friendly life;
  - a galaxy whose non-intelligent life is all neutral.

### Enclaves and A.R.I.
- **Each Enclave's opinion of A.R.I. is random, set by the seed.** An Enclave might hate a Commander for their link to A.R.I., or love them for it.

### Uplift
- A Commander can **uplift** a pre-spacefaring Enclave by giving it **NT-8 or NT-9**, which lets it take to the stars and **earns favor**.

## Consequences
- **"Faction" now means a sub-group** (guild, rebel cell, order, party), not a whole government; **"Civilization"** is the state or empire. 0028's use of "faction" for whole governments is replaced. Favor and diplomacy need restating in these terms. *Proposed:* any **civilization or faction** can hold favor and be a party to diplomacy (Q59).
- **Supporting A.R.I. no longer lowers favor with all aliens.** It lowers favor with Enclaves that dislike A.R.I. and raises it with those that like it, through the ripple effect ([0029](0029-favor-system.md)).
- **Nutrillium knowledge depends on Enclave type** (amends 0018's "NPC civilizations know NT-1 to NT-9").
- Partly answers Q50: there are no NPC humans. The derelict in each arrival system, if it's an exodus ship, has no living crew.
- **Proposed:** uplifting a pre-spacefaring Enclave eventually turns it into a Local Spacefarer.
- Open: archetypes vs. fully generated personalities (Q60), uplift details (Q61), wildlife naming (Q62).
