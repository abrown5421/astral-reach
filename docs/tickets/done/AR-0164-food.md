# AR-0164 — Food

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E16 Crew survival |
| Status | Done |
| Size | M |
| Depends on | [AR-0163](AR-0163-starting-manifest.md), [AR-0118](AR-0118-favor-core.md) |
| Canon | [0040](../../lore/decisions/0040-food-medicine-logistics.md), [0047](../../lore/decisions/0047-starting-inventory.md), [0062](../../lore/decisions/0062-no-win-audit-floors.md) |
| Branch | `feat-ar-0164-food` |
| PR | [#222](https://github.com/abrown5421/astral-reach/pull/222) |

## Context

The crew eats over time; food is a real running cost but never punishing early.

## Requirements

1. Food consumption per awake person (closed form between changes).
2. A rationing policy: stretches food at a cost in favor and output; always available.
3. Starvation deaths when food runs out, each costing favor (ambient source, so the offline floor applies, AR-0125).
4. Numbers are provisional entries in the tuning module tagged **Q95** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Consumption matches headcount.
- [x] Starvation while offline never reaches collapse.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: `packages/sim/src/survival/food.ts`; state v33 adds the rationing policy to ship stores.

- **Eating** (0040, 0047 77b): 250 kg a game year for everyone awake (the departments' crew and crew in transfer), worked out in closed form between changes. Anything that changes the food, headcount or policy settles first and reschedules after.
- **Running out:** a `food-runs-out` timer, set from arrival, marks when the stores empty. From then, a `starvation` timer every game month (about 2 real hours) takes 2% of those awake (at least one), from the departments with the most crew. Food coming in (`addFood`, for hunting and trade) stops it and restarts the clock.
- **Favor:** each death costs 0.5 favor with every internal faction, twice that with factions that object to shortages. The loss is ambient, so the offline floor holds it back: two weeks of starving offline reach Unrest at most, never Rebellion or a Collapse Crisis (0049).
- **Rationing** (`set-rationing`, always available, 0062 92e): everyone eats 60%. It costs favor each game month (an ambient loss with the same weighting) and output: tasks run 20% slower, through the morale factor.
- **Manifest view:** gains the food clock (awake headcount, kg a game year, when it runs out, rationing), and the ship stores show food as of now.
- Tests about other systems strip the food timers (`withoutFoodClock`, as the kit does for head departures). The new timer shifts timer IDs, so `absent-commander`'s heads leave differently (four now); `fresh-start` lists the food timer.

Walk (API, local, `fresh-start`): at arrival 248 t of food ran out in 11.03 real days at 22,500 kg a game year. Rationing stretched it to 18.38 days (13,500 kg); turning it off put it back. After a 12-day skip the food had run out and eleven starvation rounds of 2 deaths had taken the awake count from 90 to 68, with favor dropping a tier.
