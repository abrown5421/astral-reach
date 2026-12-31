# AR-0157 — Refining landscape

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E15 Mining, refining and materials |
| Status | Done |
| Size | M |
| Depends on | [AR-0001](AR-0001-seeded-rng.md), [AR-0079](AR-0079-generator-version-1.md) |
| Canon | [0060](../../lore/decisions/0060-refining.md) |
| Branch | `feat-ar-0157-refining-landscape` |
| PR | [#215](https://github.com/abrown5421/astral-reach/pull/215) |

## Context

A hidden, seeded landscape maps refinery settings to output, the same across a galaxy.

## Requirements

1. Generate per galaxy: three settings (Temperature, Field Strength, Gravity Gradient), 7 steps each; peaks per behavior with variants (high-yield, fast, clean, dirty); NT-9 narrow and hard; unstable behaviors at the dangerous edges.
2. A pure function `refine(settings, oreKg, grade)` returning a spectrum with byproducts.
3. Part of the generator version (AR-0079).
4. Numbers are provisional entries in the tuning module tagged **Q91** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Landscapes are deterministic per seed.
- [x] NT-7 and NT-8 peaks are broad; NT-9 narrow.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: `packages/sim/src/refining/landscape.ts`; registered in generator version 1 as `refining.landscape`, with a `refining` fingerprint added to the v1 fixture (no real galaxy exists yet).

- **Settings** (0060 40a): Temperature, Field Strength and Gravity Gradient, 7 steps each (343 combinations).
- **Peaks** (Q91): NT-7 and NT-8 get 3 each and NT-9 gets 2, each one a different variant (high-yield, fast, clean or dirty), placed in the interior steps. NT-1 to NT-6 get one each at an edge (one setting at step 1 or 7).
- **Broad vs narrow:** a peak's reach is a Gaussian over setting distance, 1.6 steps wide for NT-7 and NT-8 and 0.6 for NT-9. In the `astral-reach` galaxy NT-7 is at least 40% of the output at 65 settings, NT-8 at 54 and NT-9 at 2.
- **`refine(landscape, settings, oreKg, grade)`** gives a full NT-1 to NT-9 spectrum (share and kg each), the strongest peak, a time factor (fast 0.6×, high-yield 1.4×) and how many settings sit at an edge (for incident odds, AR-0158).
  - Every behavior gets a small background share, and unstable ones get more at edge settings.
  - A dirty peak spills into its unstable byproduct; a clean peak quiets the background.
- **Yields:** at a good peak, about 5, 10 and 40 kg of standard ore make 1 kg of NT-7, NT-8 and NT-9 (40b). Grade only changes how much ore is needed: residual 3×, poor 1.5×, rich 0.75× (40c, R6).
- `landscapeOf(state)` caches a galaxy's landscape.
