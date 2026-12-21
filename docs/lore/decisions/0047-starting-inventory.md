# 0047 — Starting inventory and the pressure to found

Status: Accepted
Date: 2026-12-12
Area: Design
Resolves: Q77; the "pressure to found" part of Q30
Builds on: [0036](0036-quick-resolutions-batch-1.md) (NT-8 and NT-9 amounts), [0038](0038-resources-and-materials.md), [0046](0046-logistics-timing-and-alien-nutrition.md)

## Decision

### Principles
1. **Lean but never hopeless.** A careful player gets through the opening arc on the starting kit plus what they gather.
2. **Rolled from the seed**, within ranges, to two decimal places (as NT-8 and NT-9 already are).
3. **Fair within a galaxy (77d):** every starting kit has the **same total value**; only the mix varies. Some ships are rich in food and short on NT-7, others the reverse. No start is strictly better.
4. **A little of most things, never enough of the key ones.** Every department has something to work with; structural stock is too thin to repair the jump drive's frame.

### People (77a)
- **Awake crew: 10 per department** (90 at the start, with nine departments).
- **Passengers in cryostasis: 2,500.**

### Food (77b)
- Measured in **kilograms and tonnes**, at a realistic rate of about **250 kg per person per game year.**

### The starting manifest

| Category | Starting amount (rolled) |
|----------|--------------------------|
| NT-8 / NT-9 | 20.00–30.00 kg / 1.00–3.00 kg ([0036](0036-quick-resolutions-batch-1.md)) |
| **NT-7** | Enough to keep all passengers in cryo for ~10–20 game years (10–20 real days) |
| NT-1 to NT-6 | Zero to traces |
| **Food** (ship stores) | ~8–12 game years for the awake crew alone (~180–270 t at 90 crew) |
| Water, oxygen, nitrogen | Moderate tanks; the ship recycles most, so they drain slowly |
| **Medpacs** | ~20–40 |
| Structural stock (steel, aluminum, polymers, copper, solder) | Small: minor repairs, not the frame |
| Spare components | A few |
| **A.R.I. Credits** | ~500–1,500 |
| Everything else | Zero (rare and invented materials, Enclave currencies, specific treatments) |

Ranges are starting values, balanced through the fixed total value and tuned in playtesting.

### When NT-7 runs out (77c: developer's choice)
1. **Passengers must be woken**, in groups. Every waking passenger eats, so the food clock speeds up.
2. **If food also runs out, people slowly die**, and each death **costs favor with your own people.** This can feed into collapse, the one way to lose ([0029](0029-favor-system.md)).

### Visible manifest (77e)
The ship's **manifest** is one of the first screens the player sees.

### Pressure to found (77f, part of Q30)
Before founding, the pressure is **soft**: the food and NT-7 clocks, with no hard deadline. Hunting, refining NT-7 from ore, and founding all ease it.

## Consequences
- Waking all 2,500 passengers multiplies food use roughly 28-fold (about 625 t per game year more), so waking is a real decision and founding is the natural release.
- Q30's other part stays open: can the vessel itself be lost?
- Death by starvation is reachable only through the Commander's own neglect, within the existing collapse exception.

## Proposed (not accepted)
- **Food guarantee for no dead-end starts (CLAUDE.md shared-galaxy rule 9):** a start whose arrival system has no huntable life and no habitable world must still be survivable. Proposed: the starting food roll's minimum covers the opening arc with no hunting at all, or every arrival system guarantees huntable life.
