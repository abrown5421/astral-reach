# AR-0400 — Radial space dust

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Done |
| Size | S |
| Depends on | [AR-0399](AR-0399-living-sign-in-backdrop.md) |
| Canon | [0124](../../lore/decisions/0124-radial-dust-and-sound-files.md), [0123](../../lore/decisions/0123-living-sign-in-backdrop.md) |
| Branch | `feat-ar-0400-radial-space-dust` |
| PR | [#132](https://github.com/abrown5421/astral-reach/pull/132) |

## Context

The sign-in backdrop's dust all drifts one way, along the dust band. The developer asked for it to move in many directions (0124).

## Requirements

1. Each mote travels outward from a point behind the emblem, along its own seeded direction (any angle), from near the center to beyond the field's edge.
2. A mote fades in as it leaves the center and keeps its faint opacity to the edge.
3. Each journey takes 40 to 90 seconds, with seeded start times so the motes are spread along their paths.
4. Under reduced motion, each mote rests at a seeded point on its path, so the still scene still has dust.
5. Movement stays transforms and opacity only.

## Acceptance criteria

- [x] Motes move outward in many directions, not along one axis.
- [x] Their directions cover every quarter around the center.
- [x] Reduced motion still turns the movement off.

## Test plan

**Automated:**
- Unit tests: directions cover all four quadrants; each mote starts near the center and ends beyond the field; durations are within range; the same seed gives the same motes.

**Manual:**
- Browser: watch the sign-in page for a minute; screenshots a few seconds apart.

## Out of scope

- The other layers of the backdrop.

## Notes

The center sits behind the emblem, where the dark pool behind the brand hides each mote's start.

Built with: Motes now stream outward from `DUST_CENTER` (500, 430 in field units, behind the emblem). Each has its own direction, spaced evenly around the circle with seeded jitter, so every quarter has dust. Each starts 30–90 units out, ends 820 out (past the farthest corner), and takes 40–90 s. A mote fades in over the first fifth of its journey and gathers a little speed (an ease-in curve). Under reduced motion it rests at a seeded point on its ray. Each moving layer (twinkles, motes, streaks, land, clouds) now has its own seed stream, so changing one never reshuffles another; the planet got a one-time new layout. The still stars are unchanged (the snapshot test holds).
