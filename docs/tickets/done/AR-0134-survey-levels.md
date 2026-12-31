# AR-0134 — Survey levels

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Done |
| Size | L |
| Depends on | [AR-0132](AR-0132-knowledge-model.md), [AR-0102](AR-0102-task-framework.md) |
| Canon | [0054](../../lore/decisions/0054-exploring-a-system.md) (8b–8d), [0100](../../lore/decisions/0100-surveying-details.md) (S1) |
| Branch | `feat-ar-0134-survey-levels` |
| PR | [#190](https://github.com/abrown5421/astral-reach/pull/190) |

## Context

Three survey levels reveal more about a body for more time, fuel and risk.

## Requirements

1. Three task kinds: **Orbital scan** (Telemetry lead, Science support; from anywhere in the system; ~1–2 h), **Detailed survey** (vessel at the body; ~4–6 h), **Ground survey** (landing; ~8–12 h; injury and disease exposure hooks).
2. Durations scale with body size.
3. Location reads from a vessel-location provider (E14 supplies the real one; fixtures until then). Landing is refused on bodies where it's impossible (gas giants).
4. What each level reveals: 1, type, gravity, temperature, atmosphere; 2, deposits (as estimates), signs of life, hazards; 3, exact deposit estimates, species, landing sites.
5. Completion updates knowledge and emits readouts.
6. Numbers are provisional entries in the tuning module tagged **Q105** (AR-0004).
7. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Each level reveals exactly its facts.
- [x] Location and landing rules are enforced.
- [x] Bigger bodies take longer.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Travel (E14).
- Injury and disease (E16).

## Notes

Readouts should hint at what a deeper survey might find.

Built with: The three survey levels (`packages/sim/src/survey/levels.ts`, `reveal.ts`):

| Level | Task kind | Lead + support | Needs | Real hours (Q105) |
|---|---|---|---|---|
| 1 | `orbital-scan` | Telemetry + Science | the body in the vessel's system | 1–2 |
| 2 | `detailed-survey` | Science + Telemetry | the vessel able to reach the body | 4–6 |
| 3 | `ground-survey` | Science + Tactical | the above, and a surface to land on | 8–12 |

- **Duration** runs from the low end for the smallest bodies to the high end for the largest, by the logarithm of the radius (0.05 to 12 Earth radii), before the department factors. `baseDuration` in the task framework now also gets the state and Commander, so a kind can depend on what it's aimed at.
- **Refused:** a body not found yet, a system the vessel isn't in, an unreachable body (levels 2 and 3, from the location provider), a ground survey with nowhere to land.
- **Reveals** (each level includes those below, recomputed from the seed): 1, type, gravity, temperature, air; 2, regions with terrain, climate and hazards, deposits (material and place; estimates come with AR-0135) and signs of life; 3, species (form, habitat, sapient) and landing sites (land regions free of volcanism, storms and floods; else the calmest).
- **Readouts:** the level, the capability used, and a hint at what the next level may find.
- **Landing hook:** a ground survey calls `SurveyHooks.landed` (injury and disease exposure, E16); none yet.
- An Enclave home world's people are read from the galaxy's Enclave placements, worked out only when the body could be one.
- The department panel doesn't offer the survey kinds (they need a body; they start from the system map).
- Design calls: detailed survey led by Science with Telemetry; ground survey by Science with Tactical (the landing party's guard); levels can be done out of order.

Walk (local API, `fresh-start`): an orbital scan, a detailed survey and a ground survey of PMG-5228 k (queued behind each other); 30 hours later the view showed an ice world at 0.32 g and 29 K under thin nitrogen, eight regions, 14 deposits, signs of life and its species. The Postman folder Galaxy / Surveying (13 requests) passed.
