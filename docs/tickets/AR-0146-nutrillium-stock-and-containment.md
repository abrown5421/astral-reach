# AR-0146 — Nutrillium stock and containment

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E14 Travel and Nutrillium |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0092](done/AR-0092-commander-and-starting-state.md), [AR-0009](done/AR-0009-command-framework.md) |
| Canon | [0102](../lore/decisions/0102-the-nutrillium-ladder.md), [0060](../lore/decisions/0060-refining.md), [0038](../lore/decisions/0038-resources-and-materials.md) |
| Branch | `feat-ar-0146-nutrillium-stock-and-containment` |
| PR | |

## Context

All nine Nutrillium behaviors are materials. NT-1 to NT-4 and NT-6 decay unless contained, and overfilling containment risks incidents.

## Requirements

1. NT-1 to NT-9 as inventory materials with their glossary names (Flash, Static, Bloom, Echo, Rift, Anchor, Slow, Burn, Fold).
2. **Containment capacity** from the vessel (structures add more later; Anchor lining raises it).
3. **Decay** for NT-1 to NT-4 and NT-6, computed in closed form (fastest at the bottom of the ladder); none for NT-5, 7, 8, 9.
4. Unstable NT stored beyond capacity risks **incidents** (injuries or lost stock, never catastrophic) as seeded timers.
5. A `VentNutrillium` command (free, instant) and a standing order to vent byproducts automatically.
6. Numbers are provisional entries in the tuning module tagged **Q119, Q91** (AR-0004).
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Decay matches the closed form over any gap.
- [ ] Incidents fire only over capacity.
- [ ] Venting works as a command and a standing order.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
