# AR-0155 — Extraction

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E15 Mining, refining and materials |
| Status | Done |
| Size | L |
| Depends on | [AR-0154](AR-0154-materials-catalog.md), [AR-0134](AR-0134-survey-levels.md) |
| Canon | [0038](../../lore/decisions/0038-resources-and-materials.md), [0073](../../lore/decisions/0073-regrowth.md), [0078](../../lore/decisions/0078-puzzle-layers.md), [0100](../../lore/decisions/0100-surveying-details.md) |
| Branch | `feat-ar-0155-extraction` |
| PR | [#213](https://github.com/abrown5421/astral-reach/pull/213) |

## Context

Mining takes ore from deposits. Anyone can mine anywhere.

## Requirements

1. Mining task kinds (from the vessel early; extractors arrive with structures, E21) on known deposits.
2. Yield from grade, the accessible face, the best-plot bonus from a Core Sample (AR-0139), department level and an optional Flash blasting charge (AR-0147).
3. Shared deposits: other Commanders' mining draws from the same face (a stored change).
4. Extraction policy: sustainable or strip (feeds regrowth, AR-0156).
5. Numbers are provisional entries in the tuning module tagged **Q103** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Yields follow the factors.
- [x] Shared deposits deplete for everyone.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: `packages/sim/src/materials/` (`faces.ts`, `mining.ts`, `mining-view.ts`).

- **Accessible faces** (state v30, with a migration): only what's been mined is stored, the face left after the last batch and when. A deposit with no entry is full. One face per deposit for everyone (0073 75g).
  - Residual-grade Nutrillium ore draws on the system's residual stock (AR-0151): one stock for mining and the crude protocol.
  - The face doesn't regrow yet: AR-0156.
- **`mine-deposit`** (Mining and Refining): one batch from a known deposit into the cargo hold.
  - Needs the vessel orbiting the body and a Detailed Survey there; the vessel stays in orbit while it mines.
  - Yield: a base by rarity (120, 60, 20, 6 kg; Nutrillium ore like Uncommon) × Richness × (1 + 0.2 per level above 1) × 1.25 once a Core Sample struck the core × 1.25 with a Blasting Charge (0.05 kg NT-1) × 1.5 stripping. About 2 real hours a batch (Q103).
  - **Extraction policy:** sustainable stops while half the face is left; strip works it down to nothing.
  - The yield is worked out when the batch ends, from the face then, and only what fits loads; the rest stays in the deposit.
- **`mining` view part:** the body the vessel orbits, its known deposits, each face's share left, and what a batch would load under each policy, with any problem.
- Ownership consequences wait for territory (E24+).

Walk (Postman, **Materials** folder, local API, `survey-ready`): no deposits before the Detailed Survey; after it, full faces and both policies (strip 1.5×); a sustainable batch started; plotting a course meanwhile was refused; six hours on, the batch was aboard and the face below full. Travel and Surveying folders still pass.
