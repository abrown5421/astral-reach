# AR-0169 — Treatments and resistance

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E16 Crew survival |
| Status | Done |
| Size | M |
| Depends on | [AR-0168](AR-0168-disease-and-outbreaks.md), [AR-0160](AR-0160-recipes-and-fabrication.md) |
| Canon | [0040](../../lore/decisions/0040-food-medicine-logistics.md), [0041](../../lore/decisions/0041-disease-and-medicine.md), [0074](../../lore/decisions/0074-master-material-list.md) |
| Branch | `feat-ar-0169-treatments-and-resistance` |
| PR | [#227](https://github.com/abrown5421/astral-reach/pull/227) |

## Context

Treatments unlock through research; resistance is permanent and civilization-wide.

## Requirements

1. Treatment research by infection type (until done, only Medpacs work).
2. Supply recipes: Medpacs from common materials; Antivirals, Antibacterials and Antifungals need a biological ingredient.
3. Resistance: five levels per infection type, civilization-wide, permanent.
4. Standing medical orders craft Medpacs when stock runs out.
5. Numbers are provisional entries in the tuning module tagged **Q95** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Research unlocks treatments.
- [x] Resistance lowers exposure.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: `packages/sim/src/survival/medicine.ts`; state v38 adds each Commander's medicine: the infection types seen and researched, resistance levels and treatment doses in stock.

- **Treatment research** (`research-treatment`, Medical with Science, 4 game months): opens at milestone 1 and needs samples, an outbreak of that type among the crew. Until a type is researched only Medpacs work against it (0041 79f).
- **Medical supplies** (`make-medical-supplies`, Medical, 10 game days a batch, up to 10 batches): Medpacs from water, polymers and carbon (10 a batch, into the ship stores); Antivirals, Antibacterials and Antifungals from water, polymers and Medical Extracts (10 doses), or Solace Lichen in place of the extracts (15 doses), once researched (0041 79h, 0074). Mining and Refining renders Medical Extracts from Fauna Harvest, Flora Harvest or Solace Lichen.
- **The matching treatment** (`treat-outbreak` with `treatment`): cures an outbreak at any level for the same doses; the wrong one does nothing; unresearched ones are refused (0042 80e).
- **Resistance** (`build-resistance`, Medical): five permanent, civilization-wide levels per infection type, each cutting exposure by 15% (to 75%) and starting outbreaks milder (two half-steps at the top); each level costs more Medical Extracts and time (0041 79g, 0042 80f).
- **Standing medical orders** (0041 79i, 0062 92f): while the Commander is away, each half-step of an outbreak's course is treated first, with the matching treatment if in stock (a cure), else Medpacs, crafted from the hold when the stores run out.
- **View:** each outbreak's infection type, and the manifest's medicine. Numbers are Q95.

Walk (API, local, `hunting-ground`): the second hunt of b2:sp8 started a viral outbreak. Antivirals were refused before research, and bacterial research was refused for want of samples. Treatment Research finished in about 11 hours (Medical runs one task at a time, so the rest queued behind it); standing orders cured the outbreak with 9 Medpacs while away. Then Build Resistance reached viral level 1 (−15%), a Medpac batch added 10, and two antiviral batches gave 20 doses. A later fungal outbreak was treated by standing orders with Medpacs.
