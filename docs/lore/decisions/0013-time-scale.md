# 0013 — Time scale: 1 real day = 1 game year

Status: Accepted, completed by 0104
Date: 2026-12-10
Area: Design + Technical

## Context
Open question Q25. Game content is measured in years (species lifespans, civilization history, development), while play happens in real hours and days ([0002](0002-time-model.md)). The two needed a fixed relationship.

## Decision
**1 real day = 1 game year.** Game time runs 365× faster than real time.

| Real time | Game time |
|-----------|-----------|
| 1 minute | ~6 game hours |
| 1 hour | ~15 game days |
| 6 hours (a survey) | ~3 game months |
| 1 day | 1 game year |
| 1 week | 7 game years |
| 1 month | ~30 game years |
| 1 year | 365 game years |

*(Correction to the original table: 1 real hour = 365 ÷ 24 ≈ 15.2 game days, not 1.5. The other rows are consistent.)*

- **Game rules express durations in game time** (a survey takes "3 game months"). The UI can show both game time and the real time remaining.
- The conversion is **one constant** in `packages/sim`. Nothing else hard-codes the ratio.
- Every galaxy uses the same scale, so the "one clock for everyone" rule holds.

## Alternatives considered
- **1:1 with real time:** lifespans and history would never visibly change; a civilization simulator needs generations to pass.
- **Abstract time with no calendar:** loses the sense of history and makes lore dates meaningless.

## Consequences
- **Generations pass during play.** A human lifetime (~80 game years) lasts about 80 real days. The Commander, crew, and department heads all age and die on that scale unless the design says otherwise (Q29).
- **Civilizations visibly change.** A galaxy that has been running for a real year has had 365 years of history. That makes Q21 (do NPC civilizations act on their own?) more important.
- **Other provisional numbers, converted:** the 2–4 week enrollment window means the last Commander to join is 14–28 game years behind the first. The 3-day neglect grace period is 3 game years. The 24–48 hour war delay is 1–2 game years. These may need re-tuning with the calendar in mind.
- Changing the constant after launch would shift every timer and date in every galaxy. Treat it as fixed once live.
