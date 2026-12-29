# AR-0083 — Species from physics

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E08 Life and civilization generation |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0082](done/AR-0082-biospheres.md) |
| Canon | [0095](../lore/decisions/0095-life-generation.md), [0036](../lore/decisions/0036-quick-resolutions-batch-1.md) (Q60), [0032](../lore/decisions/0032-life-layers-and-enclaves.md), [life and civilizations](../lore/world/life-and-civilizations.md) (principles 1, 2, 7) |
| Branch | `feat-ar-0083-species-from-physics` |
| PR | |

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
8. Pure and deterministic in `packages/sim`, using only seeded streams; nothing generated is stored ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [ ] Traits follow physics consistently (tested with paired worlds that differ in one factor).
- [ ] Exotic kinds appear where allowed.
- [ ] Disposition and hunting flags are present for every UL.
- [ ] Sapience is derived from several traits.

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
