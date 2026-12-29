# AR-0157 — Refining landscape

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E15 Mining, refining and materials |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0001](done/AR-0001-seeded-rng.md), [AR-0079](done/AR-0079-generator-version-1.md) |
| Canon | [0060](../lore/decisions/0060-refining.md) |
| Branch | `feat-ar-0157-refining-landscape` |
| PR | |

## Context

A hidden, seeded landscape maps refinery settings to output, the same across a galaxy.

## Requirements

1. Generate per galaxy: three settings (Temperature, Field Strength, Gravity Gradient), 7 steps each; peaks per behavior with variants (high-yield, fast, clean, dirty); NT-9 narrow and hard; unstable behaviors at the dangerous edges.
2. A pure function `refine(settings, oreKg, grade)` returning a spectrum with byproducts.
3. Part of the generator version (AR-0079).
4. Numbers are provisional entries in the tuning module tagged **Q91** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Landscapes are deterministic per seed.
- [ ] NT-7 and NT-8 peaks are broad; NT-9 narrow.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
