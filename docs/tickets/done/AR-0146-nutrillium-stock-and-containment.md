# AR-0146 — Nutrillium stock and containment

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E14 Travel and Nutrillium |
| Status | Done |
| Size | M |
| Depends on | [AR-0092](AR-0092-commander-and-starting-state.md), [AR-0009](AR-0009-command-framework.md) |
| Canon | [0102](../../lore/decisions/0102-the-nutrillium-ladder.md), [0060](../../lore/decisions/0060-refining.md), [0038](../../lore/decisions/0038-resources-and-materials.md) |
| Branch | `feat-ar-0146-nutrillium-stock-and-containment` |
| PR | [#202](https://github.com/abrown5421/astral-reach/pull/202) |

## Context

All nine Nutrillium behaviors are materials. NT-1 to NT-4 and NT-6 decay unless contained, and overfilling containment risks incidents.

## Requirements

1. NT-1 to NT-9 as inventory materials with their glossary names (Flash, Static, Bloom, Echo, Rift, Anchor, Slow, Burn, Fold).
2. **Containment capacity** from the vessel (structures add more later; Anchor lining raises it).
3. **Decay** for NT-1 to NT-4 and NT-6, computed in closed form (fastest at the bottom of the ladder); none for NT-5, 7, 8, 9.
4. Unstable NT stored beyond capacity risks **incidents** (injuries or lost stock, never catastrophic) as seeded timers.
5. A `VentNutrillium` command (free, instant) and a standing order to vent byproducts automatically.
6. Numbers are provisional entries in the tuning module tagged **Q119, Q91** (AR-0004).
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Decay matches the closed form over any gap.
- [x] Incidents fire only over capacity.
- [x] Venting works as a command and a standing order.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: Nutrillium stock and containment (`packages/sim/src/nutrillium/`; 0102, 0060 40d, 0038):

- **Behaviors:** NT-1 to NT-9 with their glossary names (Flash, Static, Bloom, Echo, Rift, Anchor, Slow, Burn, Fold). NT-1 to NT-6 are unstable and held in containment; all of them but NT-5 decay outside it.
- **Stock** per Commander (galaxy state v25, `nutrillium`), settled at a time. **Containment** (5 kg from the vessel; linings with a wear-out time are ready for Anchor lining, AR-0147) holds the bottom of the ladder first. What's contained keeps; what's outside halves every half-life (NT-1 30 game days, NT-2 60, NT-3 120, NT-4 240, NT-6 a game year), in closed form: contained amounts never change between changes, so settling part-way gives the same result. Uncontained stock below a gram is gone.
- **Incidents:** a seeded timer while at least 0.1 kg of an unstable behavior sits beyond containment, every 60–180 game days (about 4–12 real hours). Each costs 20–50% of one behavior's uncontained stock (Flash the most prone) and may injure up to 2 crew (a hook: injuries do nothing until E16). Contained stock and NT-7 to NT-9 are never touched; the watch stops when too little is left outside.
- **Commands:** `vent-nutrillium` (an unstable behavior, some or all; free and instant) and `set-vent-order` (`keep`, `vent-overflow` (the default) or `vent-all`), applied to byproducts as refining (E15) adds them.
- **Starting stock:** NT-8 20–30 kg and NT-9 1–3 kg, rolled to two decimals (a starting part). Commanders from before this have the same roll, as of when they joined.
- A `nutrillium` task input (tasks take NT by behavior, given back if cancelled) and a `nutrillium` view part. Numbers in tuning (Q119, Q91).
- Design calls: containment holds the bottom of the ladder first; NT-5 takes containment (0060: byproducts NT-1 to NT-6) but never decays; the default vent order vents the overflow, so new Commanders don't meet incidents unless they choose to keep; incidents need 0.1 kg outside (smaller leftovers risk nothing); NT-7 waits for cryostasis (AR-0163, AR-0165).

Walk (API, local, `fresh-start`): the view showed NT-8 Burn 21.22 kg and NT-9 Fold 2.05 kg, containment 0/5 kg, vent order vent-overflow; venting NT-1 with none held: 422 "There is no NT-1 (Flash) to vent."; venting NT-9: 400; `set-vent-order keep`: 200 and the view showed it; three days later the stock was unchanged (NT-8 and NT-9 never decay). New Postman folder Galaxy/Travel and Nutrillium (6 requests) passed.
