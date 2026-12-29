# AR-0400 — Radial space dust

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0399](done/AR-0399-living-sign-in-backdrop.md) |
| Canon | [0124](../lore/decisions/0124-radial-dust-and-sound-files.md), [0123](../lore/decisions/0123-living-sign-in-backdrop.md) |
| Branch | `feat-ar-0400-radial-space-dust` |
| PR | |

## Context

The sign-in backdrop's dust all drifts one way, along the dust band. The developer asked for it to move in many directions (0124).

## Requirements

1. Each mote travels outward from a point behind the emblem, along its own seeded direction (any angle), from near the center to beyond the field's edge.
2. A mote fades in as it leaves the center and keeps its faint opacity to the edge.
3. Each journey takes 40 to 90 seconds, with seeded start times so the motes are spread along their paths.
4. Under reduced motion, each mote rests at a seeded point on its path, so the still scene still has dust.
5. Movement stays transforms and opacity only.

## Acceptance criteria

- [ ] Motes move outward in many directions, not along one axis.
- [ ] Their directions cover every quarter around the center.
- [ ] Reduced motion still turns the movement off.

## Test plan

**Automated:**
- Unit tests: directions cover all four quadrants; each mote starts near the center and ends beyond the field; durations are within range; the same seed gives the same motes.

**Manual:**
- Browser: watch the sign-in page for a minute; screenshots a few seconds apart.

## Out of scope

- The other layers of the backdrop.

## Notes

The center sits behind the emblem, where the dark pool behind the brand hides each mote's start.
