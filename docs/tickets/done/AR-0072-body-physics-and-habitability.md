# AR-0072 — Body physics and habitability

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E07 Galaxy generation |
| Status | Done |
| Size | M |
| Depends on | [AR-0071](AR-0071-planetary-systems.md) |
| Canon | [0094](../../lore/decisions/0094-galaxy-shape-and-generation.md) (G3), [0065](../../lore/decisions/0065-the-home-world.md) (10a–10d), [glossary: Habitability](../../lore/glossary.md) |
| Branch | `feat-ar-0072-body-physics-and-habitability` |
| PR | [#110](https://github.com/abrown5421/astral-reach/pull/110) |

## Context

Habitability decides where people can live. It comes from six factors, five of them physical, each with a hidden terraforming ceiling (0065).

## Requirements

1. For each body: surface gravity, temperature (from star brightness and orbit), atmosphere (breathable, thin, toxic, none, with pressure and main gases), water (none to oceans), radiation (from the star and the body's protection), and composition class (used by deposits).
2. The **habitability tier** (Ideal, Habitable, Marginal, Harsh, Hostile) computed from the six factors; the **native life** factor is an input that defaults to "none" until life generation (E08) supplies it.
3. A hidden **terraforming ceiling** for each factor (0065 10d), seeded and never shown directly.
4. Values follow real physics, simplified (G3): no exact climate model.
5. All numbers are provisional entries in the tuning module tagged **Q115** (AR-0004).
6. Pure and deterministic in `packages/sim`, using only seeded streams (AR-0001, AR-0002); nothing generated is stored ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [x] Factors are physically consistent (hotter nearer bright stars; thicker atmospheres on larger rocky worlds).
- [x] Tiers follow the six factors as specified.
- [x] Ceilings exist for every factor and are never below the current value.
- [x] Habitable-or-better worlds appear at a tuned, uncommon rate.

## Test plan

**Automated:**
- Seed regression fixtures: known seeds produce stored expected output.
- Consistency and rate tests over many bodies.

**Manual:**
- None; covered by tests. (The maps that show this arrive in E13.)

## Out of scope

- Native life (E08).
- Terraforming (E20).

## Notes

The tier function must be shared with the terraforming epic so a changed factor recomputes the tier the same way.

Built with: Built `generateBodyPhysics` (`space/physics.ts`) and the shared rating rules (`space/habitability.ts`). Each factor is rated on the five-tier scale, and the world's tier is its worst factor; that's a default where Q95 is open, and terraforming reuses the same function. Gravity's terraforming ceiling equals its current value (gravity can't be terraformed; gene therapy adapts the people instead); other ceilings are seeded 0–4 steps better. Native life is an input; until E08 supplies it, "none" counts as no hazard. Temperature is starlight plus albedo plus greenhouse (calibrated so Earth is about 288 K). Oxygen atmospheres form only on wet worlds inside the Habitable Zone. Water is frozen below a 253 K mean. Measured over 3,000 systems: 2.8% have a Habitable-or-better world, Ideal worlds are rarer, and more than 30% have a Harsh-or-better candidate. Q95 thresholds are in `tuning.habitability`, physics in `tuning.generation` (Q115). Added the **Composition Class** glossary entry.
