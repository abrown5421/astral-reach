# AR-0071 — Planetary systems

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E07 Galaxy generation |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0070](done/AR-0070-stars.md) |
| Canon | [0094](../lore/decisions/0094-galaxy-shape-and-generation.md) (G3), [0054](../lore/decisions/0054-exploring-a-system.md) (8a), [0004](../lore/decisions/0004-seeded-generation.md) |
| Branch | `feat-ar-0071-planetary-systems` |
| PR | |

## Context

Each system's bodies, in orbit order, are what players survey, mine, settle and fight over.

## Requirements

1. Generate bodies around each star from the system seed: count and spacing of orbits, and each body's type: **rocky, super-Earth, ocean, ice, gas giant, ice giant, dwarf**, plus **asteroid belts** and **comets**, with type odds shaped by distance from the star (rocky inside, giants and ice outside).
2. Moons for planets (more for giants), and rings where fitting.
3. Each body: stable ID, orbit distance, orbit period, size and mass.
4. Flag which bodies are **known on arrival**: the star and the large planets; moons, belts and small bodies must be found by scanning (0054 8a).
5. Body seeds from the system seed and body ID (AR-0002).
6. All numbers are provisional entries in the tuning module tagged **Q115** (AR-0004).
7. Pure and deterministic in `packages/sim`, using only seeded streams (AR-0001, AR-0002); nothing generated is stored ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [ ] Every system yields a valid, ordered list of bodies.
- [ ] Type odds follow distance from the star.
- [ ] Known-on-arrival flags follow 0054.
- [ ] IDs and seeds are stable.

## Test plan

**Automated:**
- Seed regression fixtures: known seeds produce stored expected output.
- Statistical tests over many systems.

**Manual:**
- None; covered by tests. (The maps that show this arrive in E13.)

## Out of scope

- Physical properties (AR-0072).
- Discovering bodies by scanning (E13).

## Notes

Empty systems are allowed, but rare; the arrival guarantees (AR-0077) never depend on luck.
