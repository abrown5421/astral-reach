# AR-0166 — Hunting

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E16 Crew survival |
| Status | Done |
| Size | M |
| Depends on | [AR-0134](AR-0134-survey-levels.md) |
| Canon | [0040](../../lore/decisions/0040-food-medicine-logistics.md), [0046](../../lore/decisions/0046-logistics-timing-and-alien-nutrition.md), [0041](../../lore/decisions/0041-disease-and-medicine.md) |
| Branch | `feat-ar-0166-hunting` |
| PR | [#224](https://github.com/abrown5421/astral-reach/pull/224) |

## Context

Hunting gives food and materials, with disease risk and nutrition set by biochemical similarity.

## Requirements

1. Hunting task kinds on surveyed fauna and Ferals: food and materials.
2. Nutrition by biochemical similarity; very alien food can be toxic (poisoning treated as an injury).
3. Science can identify nutrition and toxicity by surveying a species first.
4. Disease exposure per hunt (AR-0168).
5. Numbers are provisional entries in the tuning module tagged **Q95** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Yields and nutrition follow similarity.
- [x] Unsurveyed meat can poison.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: `packages/sim/src/survival/hunting.ts`; state v35 adds what each Commander knows of the species they hunt.

- **Hunting** (`hunt`, Hunting department, a game month): hunts a huntable species on a body the Commander has ground-surveyed, with the vessel there. One hunt carries back up to 3,000 kg (20% more per level above 1): whole animals for small species, what can be butchered and carried for big ones. Half is meat; a tenth is Fauna Harvest for the cargo hold.
- **Biochemical Similarity** (0046 83, 0042 80a): edible (carbon-and-water) life's seeded nutrition is its similarity (0.4–0.9), and 1 kg of meat is that many kg of food. Other chemistries are too alien to eat (0.15 down to 0.05): hunting them brings back materials only.
- **Toxicity** (0046's proposal, Q95): seeded per species, chance 0.4 × (1 − similarity). Eating unsurveyed toxic meat poisons 5% of those awake (at least one; a `poisoned` event and a hook for injuries, AR-0167), the meat is thrown out, and the species is known to be toxic from then on.
- **Species Survey** (`survey-species`, Science, 15 game days): reveals nutrition, similarity and toxicity, so toxic meat is thrown out before anyone eats it.
- **Disease exposure:** every hunt calls an exposure hook with the similarity and whether the meat was eaten (outbreaks, AR-0168).
- Species IDs are only unique within a system, so knowledge and toxicity are keyed `systemId/speciesId`. Ground survey facts now say whether each species is huntable.
- New scenario `hunting-ground` (seed `hunt-5`): in orbit of a ground-surveyed b2 with edible and toxic prey.

Walk (API, local, `hunting-ground`): 15 huntable species on b2. A hunt aimed at a missing species was refused. Science surveyed b2:sp8 (nutrition 87.4, not toxic). An unsurveyed hunt of b2:sp9 (1,255 small animals) poisoned 5 of the 90 awake, gave no food and 300 kg of Fauna Harvest. Hunting sp8 brought 1,263 kg of food (12 animals). A second sp9 hunt poisoned no one; its readout first said toxicity was unknown (fixed: it now says toxic).
