# AR-0082 — Biospheres

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E08 Life and civilization generation |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0081](done/AR-0081-life-trait-model.md), [AR-0073](done/AR-0073-regions.md) |
| Canon | [0095](../lore/decisions/0095-life-generation.md) (L1, L4), [0065](../lore/decisions/0065-the-home-world.md) (10a), [life and civilizations](../lore/world/life-and-civilizations.md) |
| Branch | `feat-ar-0082-biospheres` |
| PR | |

## Context

Whether a world has life, and how much, comes from its physics. Life is also the sixth habitability factor.

## Requirements

1. For each body, on demand: whether it has life (about 10–15% of worlds overall, weighted by physics), and a **richness** level.
2. Supply the **native life** factor to the habitability calculation (AR-0072), replacing its default.
3. How many species live on the body and in each region, by richness and region conditions.
4. Space-dwelling UL (fauna in belts, rings or gas giant atmospheres) where conditions allow.
5. All numbers are provisional entries in the tuning module tagged **Q116** (AR-0004).
6. Pure and deterministic in `packages/sim`, using only seeded streams; nothing generated is stored ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [ ] Life rates match targets across many bodies.
- [ ] The native-life factor flows into habitability.
- [ ] Barren worlds (no atmosphere, extreme radiation) rarely hold life except hardy or exotic kinds.

## Test plan

**Automated:**
- Seed regression fixtures: known seeds produce stored expected output.
- Rate tests over many bodies.

**Manual:**
- None; covered by tests.

## Out of scope

- The species themselves (AR-0083).

## Notes

Arrival systems may have no life at all ("every start differs").
