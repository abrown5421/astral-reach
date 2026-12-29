# AR-0086 — Enclave identity

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E08 Life and civilization generation |
| Status | Done |
| Size | L |
| Depends on | [AR-0085](AR-0085-civilization-placement.md) |
| Canon | [0095](../../lore/decisions/0095-life-generation.md) (L2), [0036](../../lore/decisions/0036-quick-resolutions-batch-1.md) (Q60), [0032](../../lore/decisions/0032-life-layers-and-enclaves.md), [0033](../../lore/decisions/0033-favor-holders-and-internal-factions.md), [0059](../../lore/decisions/0059-combat.md) (88o), [0085](../../lore/decisions/0085-uplift.md), [0018](../../lore/decisions/0018-nutrillium-ore-and-refining.md) |
| Branch | `feat-ar-0086-enclave-identity` |
| PR | [#124](https://github.com/abrown5421/astral-reach/pull/124) |

## Context

Each Enclave is an archetype with rolled traits, shaped by its home world, plus everything the rules need to treat it as a civilization.

## Requirements

1. The 16 **archetypes** (0095 L2) as data: trait ranges, **world affinities** (weights from home-world physics), and type weights.
2. Pick each Enclave's archetype by weighted roll from its home world's affinities and its type; roll traits within the archetype's ranges.
3. **Scavenger Clans** are placed only where wreckage exists: near ruin or anomaly sites (AR-0078), fallen Enclaves, or old war debris from history (AR-0087 feeds this after the fact, so start with sites).
4. **Penal Colonies** get a seeded link to the Enclave that exiled them (living or vanished).
5. Cultures (one or more), government, technology level, and **Nutrillium knowledge by type** (none; NT-8 at minimum; NT-8 and NT-9).
6. Internal **factions** (the sixth layer) that can hold favor and act in diplomacy (0033).
7. **Opinion of A.R.I.** (seeded, hatred to love), **view of uplift** (0085), and **readiness** inputs for pre-spacefaring Enclaves.
8. **Combat character:** cohesion and doctrine inputs from traits (0059 88o).
9. All numbers are provisional entries in the tuning module tagged **Q116** (AR-0004).
10. Pure and deterministic in `packages/sim`, using only seeded streams; nothing generated is stored ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [x] Every Enclave has an archetype and traits within range.
- [x] Affinities shift archetype odds as expected on test worlds.
- [x] Scavenger Clans appear only near wreckage; Penal Colonies always have an exiler link.
- [x] All rule inputs (A.R.I. opinion, uplift view, readiness, combat character) exist.

## Test plan

**Automated:**
- Seed regression fixtures: known seeds produce stored expected output.
- Distribution and rule tests over many seeds.

**Manual:**
- None; covered by tests.

## Out of scope

- Behavior and reactions (E27).
- Names and profiles (AR-0089).

## Notes

Archetypes are data so the list can grow without code changes.

Built with: `life/identity.ts`: `generateEnclaves(galaxySeed, tools, galaxy, placements)` turns each placement into a full Enclave.
- **Archetypes:** the sixteen archetypes are data (`tuning.life.archetypes` in `tuning/archetypes.ts`): type weights, World Affinities, trait ranges, technology bias, governments, values, faction kinds and postures. The pick is weighted by type and World Affinities (`archetypeWeights`, `worldTraitsOf`). A hive founder makes Hive Collective likely.
- **Each Enclave gets:**
  - one to three cultures;
  - a government, and technology by type plus the archetype's bias;
  - Nutrillium knowledge by type;
  - factions;
  - a random opinion of A.R.I.;
  - a View of Uplift, lowered by non-interference cultures;
  - stability and technology as readiness inputs;
  - combat character: cohesion from collectivism and discipline, plus posture, retreat threshold and surrender.
- **Scavengers and exiles:** Scavenger Clans arise only within 150 ly of a ruin or anomaly. `CivilizationSchema` gained `exilerId`: a Penal Colony's living exiler, or `vanished-<id>`.

The other numbers are `tuning.life.identity` (Q116). Identity takes about 250 ms per galaxy, most of it the site map's first build.
