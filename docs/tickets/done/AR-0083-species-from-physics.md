# AR-0083 — Species from physics

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E08 Life and civilization generation |
| Status | Done |
| Size | L |
| Depends on | [AR-0082](AR-0082-biospheres.md) |
| Canon | [0095](../../lore/decisions/0095-life-generation.md), [0036](../../lore/decisions/0036-quick-resolutions-batch-1.md) (Q60), [0032](../../lore/decisions/0032-life-layers-and-enclaves.md), [life and civilizations](../../lore/world/life-and-civilizations.md) (principles 1, 2, 7) |
| Branch | `feat-ar-0083-species-from-physics` |
| PR | [#121](https://github.com/abrown5421/astral-reach/pull/121) |

## Context

Physics shapes life: a species' traits come from its home world (very high gravity makes dense, low-to-the-ground species). This is a seed rule, so the facts are consistent and rules can use them.

## Requirements

1. Generate each species from its home body's conditions (gravity, temperature, atmosphere, radiation, star type, water), deriving body plan, size, metabolism, senses and other traits through explicit rules.
2. Allow radically non-human-shaped life: collective, distributed, synthetic, non-carbon, energy-based, where conditions allow.
3. Cognitive traits from which **sapience** is computed (no single intelligence score); sapient species are candidates for Enclaves (AR-0085).
4. For UL: **disposition** (Hostile, Neutral, Friendly) and threat level.
5. Food and medicine inputs: whether it can be **hunted** and **eaten**, its nutritional value, and its **disease risk** (inputs for E16).
6. Genetics inputs: a seeded genome profile for later sequencing (E32).
7. All numbers are provisional entries in the tuning module tagged **Q116** (AR-0004).
8. Pure and deterministic in `packages/sim`, using only seeded streams; nothing generated is stored ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [x] Traits follow physics consistently (tested with paired worlds that differ in one factor).
- [x] Exotic kinds appear where allowed.
- [x] Disposition and hunting flags are present for every UL.
- [x] Sapience is derived from several traits.

## Test plan

**Automated:**
- Seed regression fixtures: known seeds produce stored expected output.
- Physics-consistency tests.
- Distribution tests over many species.

**Manual:**
- None; covered by tests.

## Out of scope

- Naming (AR-0089).
- Disease mechanics (E16).

## Notes

The writing layer explains traits through the environment; the facts passed to it come from here.

Built with: `life/species.ts`: `generateBodySpecies(systemSeed, tools, input)` derives each biosphere species from its home world through explicit rules. IDs are `<bodyId>:sp<n>`, surface life first.
- **Physics:** gravity sets size, mass, body plan, strength and speed; the star's temperature sets eyes; radiation sets durability and senses; air and water set senses and communication; tolerances center on the home world.
- **Fixed draws:** each species draws a fixed list of numbers from its own stream, so worlds that differ in one factor differ only where that factor matters. The tests check this with paired worlds.
- **Kinds of life:** a world's first species is a producer. A few species are synthetic (rogue machines). Energy life is formless.
- **UL:** every UL gets a Disposition, a Threat, hunting and food flags (only carbon-and-water life is edible), disease risk and genome inputs.
- **Sapience:** comes from five cognitive traits (`isSapient`) and counts a hive's collective mind. Wild species never reach it; only an Enclave home's founder (`enclaveHome`, AR-0085) does.

The numbers are `tuning.life.species` (Q116). Species aren't part of the v1 fixture until AR-0090.
