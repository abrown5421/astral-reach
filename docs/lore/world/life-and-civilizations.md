# Life and Civilizations

Status: Canon for the six layers, Enclave types, Unclassified Life, and generation rules ([0032](../decisions/0032-life-layers-and-enclaves.md)). Attribute details are Draft and expected to change often.
Related: [life-model-sketch.md](life-model-sketch.md) (TypeScript sketch)

How life and societies are modeled in Astral Reach. This doc holds the **concepts**. The [TypeScript sketch](life-model-sketch.md) shows one possible shape for some layers. When implemented, the Zod schemas in `packages/sim` become the real definitions.

## The six layers

### Non-intelligent life (biological and ecological)

| Layer | What it describes |
|-------|-------------------|
| **Organism** | The individual living entity: base stats, anatomy, genetics, immediate survival behavior (eat, flee, sleep). |
| **Species** | The biological classification: shared traits, breeding compatibility, life cycles, inherent abilities. |
| **Population** | A local group of one species in a specific environment: pack behavior, territory, food chains, competition for resources. |

### Intelligent life (sociological and political): Enclaves

When a population crosses into **sapience** (self-awareness, abstract thought, tool and language use), it forms an **Enclave** and organizes in three further layers:

| Layer | What it describes |
|-------|-------------------|
| **Culture** | Shared identity, language, traditions, values. Several populations can share a culture; one species can split into several cultures. |
| **Civilization** | Organized infrastructure, governance, technology, permanent territory. The state, empire, or interstellar polity. Often includes several cultures. |
| **Faction** | Ideological, political, military, or economic sub-groups within or across civilizations: guilds, rebel cells, corporations, religious orders, political parties. Factions drive active conflict. |

### Relationships
- Most life never becomes intelligent.
- A species can have many populations in different places.
- A culture can span several populations; a species can split into several cultures.
- A civilization often includes several cultures (and possibly several species).
- Factions operate inside or across civilizations. One civilization can contain many factions; a faction can reach into several civilizations.

## Enclaves

**Enclave** is the in-world name for intelligent alien life. Every Enclave is one of three types:

| Type | Description | Nutrillium knowledge | Role |
|------|-------------|----------------------|------|
| **Pre-spacefaring** | Hasn't left its planet | None | Protect, uplift, exploit, or ignore: a moral choice that affects favor |
| **Local Spacefarer** | Holds one or a few systems | NT-8 at minimum | Early neighbors: trade partners, rivals, first real diplomacy |
| **Interstellar Power** | Empire spanning sectors | NT-8 and NT-9 | Major players: big wars, big alliances |

- **Uplift** ([0085](../decisions/0085-uplift.md)): a staged **Uplift Program**: Science assesses **readiness** (ready, premature with a risk of cultural shock, or too primitive), then a gift of NT-8 and the teaching of one of the Commander's NT-8 Processes. A **partial** uplift gives in-system flight; a **full** uplift adds NT-9 and jump knowledge. The Enclave becomes an independent Local Spacefarer (and may, in time, grow into an Interstellar Power). A **Free Uplift** angers A.R.I. and counts toward defection; a **Chartered Uplift** pleases A.R.I. but makes the Enclave an A.R.I. Client paying a tithe. Other Enclaves react through ripples and their seeded view of uplift.
- **A.R.I.:** each Enclave's opinion of A.R.I. is random, set by the seed, from hatred to love.
- Enclaves act on their own: seeded history plus reactions to Commanders ([0030](../decisions/0030-living-npc-factions.md)).
- **Enclaves can go extinct.** Engineered pathogens can exterminate an NPC species (very hard, and an Atrocity). It's a permanent, public change that leaves ruins and remains ([0063](../decisions/0063-genetics.md)).

## Archetypes and amounts ([0095](../decisions/0095-life-generation.md))

- Each Enclave has a seeded **archetype**; its traits are rolled within the archetype's ranges and shaped by its home world. Sixteen to start: Hive Collective, Merchant Houses, Theocracy, Warrior Caste, Scholar Council, Nomad Fleets, Machine Collective, Isolationists, Agrarian Commune, Federation, Oligarchy, Mystic Wanderers, Syndicate, Penal Colony, Scavenger Clans, Symbiotic Biosphere.
- **World affinities** weight which archetypes arise on which worlds. Scavenger Clans live in the wreckage of ruins, fallen Enclaves and old wars (no precursor race); Penal Colonies are alien exiles with a seeded link to the Enclave that exiled them.
- About 10–15% of worlds bear life; about 50–80 Enclaves per galaxy (about 60% pre-spacefaring, 30% Local Spacefarers, 4–8 Interstellar Powers). Provisional (Q116).
- Spacefaring Enclaves follow seeded **era curves** and timelines, computable for any moment.
- Near the starts: no spacefaring territory in an arrival system, no Interstellar Power inside a starting region, and hostile UL in the arrival system is capped.

## Unclassified Life (ULs)

Non-intelligent, non-civilized life: space fauna, swarms, rogue machines, and more. **Unclassified Life (UL)** is A.R.I.'s official name; crews call them **Ferals** ([0036](../decisions/0036-quick-resolutions-batch-1.md)).

- **Not a faction. No favor.**
- **Disposition:**

| Disposition | Behavior |
|-------------|----------|
| **Hostile** | Attacks on sight |
| **Neutral** | Attacks when provoked |
| **Friendly** | Pacifistic |

## Humans

The only humans in the galaxy are **A.R.I.**, each **Commander** with their crew and passengers, and the **other Commanders**. All other life is alien.

## Generation rules

- **Life is common:** thousands of species per galaxy, intelligent and not, hostile and friendly. The galaxy should feel vast, wide-ranging, and somewhat crowded.
- **Every start differs:** an arrival system may have life or not, intelligent or not. Whether life helps, avoids, or hinders the Commander should feel random.
- **Never generate:**
  - a galaxy with no intelligent life (no Enclaves);
  - a galaxy where all life is hostile, or all life is friendly;
  - a galaxy whose ULs are all neutral.

## Principles

1. **Life is not human-shaped.** Generation must be able to produce radically different life: non-humanoid, non-carbon, collective, distributed, synthetic, energy-based.
2. **No single intelligence score.** Whether a species is sapient depends on several cognitive traits. A hive with low individual intelligence can have very high collective intelligence.
3. **Species traits are tendencies, not achievements.** What a civilization has built belongs to the civilization.
4. **Populations are stored apart from species.** A species definition never contains a head count.
5. **Units are explicit.** Physical values carry their unit (`temperatureKelvin`, `gravityG`). Percentages are 0–100; probabilities are 0–1.
6. **Open-ended where reality is.** Classifications like kingdom or taxonomy aren't fixed lists.
7. **Physics shapes life.** A species' traits are derived from its home world's physical conditions (gravity, temperature, atmosphere, radiation, star type), so life feels physically real: very high gravity produces dense, low-to-the-ground species. This is a seed rule in `packages/sim`, not left to the writing layer ([0036](../decisions/0036-quick-resolutions-batch-1.md)).
8. **The seed picks, the writing layer describes.** The seed picks each Enclave's archetype and rolls its traits; template or AI text describes them, explaining traits through the environment ([0035](../decisions/0035-ai-characterization.md)).

## Review notes (proposed, not accepted)

- **Generated vs. stored.** Generated life isn't stored; it's recreated from the seed ([0004](../decisions/0004-seeded-generation.md)). Fields like `createdAt`, `updatedAt`, and `generatedAt` only belong on stored changes. `generatedAt` would also break determinism.
- **Every attribute should earn its place.** Tag each trait as **mechanical** (read by a rule) or **descriptive** (feeds generated text). Cut traits that are neither.
- **Overlapping fields** in the sketch to merge or clarify: `behavior.adaptability` vs. `adaptations.adaptability`; `behavior.cooperation` vs. `socialStructure.cooperationLevel`; `culture.diplomaticDisposition` vs. `diplomacy.diplomaticDisposition`; `development.technologicalLevel` vs. `military.technologicalLevel`; `culture.individualism` vs. `culture.collectivism`.
- **The sketch needs updating to six layers:** add Organism and Culture; move culture fields out of Civilization; turn the old "political entity" idea into Faction as defined here; add Enclave type and UL disposition.
- **Time scale.** Year-based fields are in game years ([0013](../decisions/0013-time-scale.md)).
- `SpeciesOrigin` is referenced in the sketch but not defined.
- The `intergalactic` stage and reach go beyond a single galaxy. Keep them only if the story needs them.

## Open

- **Q59:** who holds favor and signs treaties now that "faction" means a sub-group (proposed: civilizations *and* factions).
