# AR-0160 — Recipes and fabrication

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E15 Mining, refining and materials |
| Status | Done |
| Size | M |
| Depends on | [AR-0154](AR-0154-materials-catalog.md) |
| Canon | [0038](../../lore/decisions/0038-resources-and-materials.md), [0074](../../lore/decisions/0074-master-material-list.md) |
| Branch | `feat-ar-0160-recipes-and-fabrication` |
| PR | [#218](https://github.com/abrown5421/astral-reach/pull/218) |

## Context

Raw materials become refined materials and components through recipes.

## Requirements

1. Recipe data: inputs, outputs, department, time, facility requirement.
2. Fabrication task kinds for refining non-NT materials and building components.
3. Recipes for the jump drive repair parts (used by AR-0175, AR-0176).
4. Numbers are provisional entries in the tuning module tagged **Q99** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Recipes run as tasks.
- [x] Repair-part recipes exist.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: `packages/sim/src/materials/fabrication.ts`; recipes are data in `tuning.fabrication.recipes` (Q99).

- **Recipes** (0060 40j, materials.md): each has inputs (kg), an output (kg), game days a batch takes (4–30, about 15 minutes to 2 real hours) and a facility (the vessel, or a Fabricator at a holding, 0069). 26 for now: 18 refined materials (Water, Iron, Steel, Aluminum, Copper, Carbon, Silicon, Glass, Lead, Sintered bricks, Coolants and their routes, Stainless steel) and 8 components (Structural Frame, Wiring, Circuit Boards, Coolant Systems, three Shielding routes, Machinery). Outputs never outweigh inputs; refined outputs come only from what the master list says they come from. The Commander picks the branch (Silica Sand → Silicon or Glass). More recipes come with the systems that need them.
- **Tasks:** `refine-material` (Mining and Refining, refined outputs) and `build-component` (Engineering, components), {recipe, batches 1–10}: inputs leave the hold at the start, the output arrives at the end; time scales with batches. Refused: unknown recipe, the wrong department, a holding's facility (Stainless steel and Machinery wait for E21).
- **Repair-part recipes** (0056, 0088): `REPAIR_PART_RECIPES` maps the Structural Frame, Power Coupling (Wiring, Circuit Boards), Coolant Loop (Coolant Systems) and Radiation Shielding (lead, water ice or bricks) to their recipes. A solvability test checks every one is makeable on the vessel from the arrival floors alone; the crude Steel-from-ore and Regolith-Silicon routes need no carbon, and Coolant blends from water (0088 87a; the master list said ammonia or Phase Ice only, so Water joins Coolants' sources).
- **Fabrication view part:** every recipe with its inputs, output, time, facility, whether it runs on the vessel and how many batches the hold covers.

Walk (Postman, **Materials** folder, local API, `fresh-start`): 25 kg of Water Ice made the board show 2 batches of Water; refining 2 batches took 20 kg; Wiring as a refining task was refused (Engineering's); a day later 18 kg of Water was in the hold.
