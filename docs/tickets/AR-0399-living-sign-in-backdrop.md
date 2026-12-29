# AR-0399 — A living sign-in backdrop

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0380](done/AR-0380-sign-in-and-sign-up-design.md) |
| Canon | [0123](../lore/decisions/0123-living-sign-in-backdrop.md), [0118](../lore/decisions/0118-cold-steel-visual-identity.md), [0092](../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0399-living-sign-in-backdrop` |
| PR | |

## Context

The developer asked for movement on the sign-in and sign-up pages to make them visually stunning (0123). The starfield from AR-0380 is still.

## Requirements

1. `Starfield` gains an `animated` option, used by the sign-in frame. Without it, the starfield stays still, as now.
2. **Twinkling:** about a quarter of the stars, and the glints, dim and brighten. Each has a seeded period of 3 to 9 seconds and a seeded delay.
3. **Space dust:** 30 to 50 faint motes drift along the dust band. Each takes 40 to 90 seconds to cross, with seeded starts, and wraps around without a seam.
4. **Shooting stars:** a few seeded streaks, each visible for under a second, about one every 20 seconds between them.
5. **The planet:** seeded continents and a cloud layer, clipped to the planet's disc, scroll horizontally in seamless loops: land about every 4 minutes, clouds about every 2.5 minutes. The lit-face gradient and the atmosphere rim sit above them, so they read as a lit sphere. The atmosphere's glow breathes on a slow cycle.
6. **Calm:** nothing pulls the eye from the form (0123). Movement uses CSS transforms and opacity only, with no script running each frame. Colors come through tokens, with new land and cloud tokens from the Cold Steel palette.
7. **Reduced motion** turns every animation off and shows the same scene still (0092).
8. Same seed, same scene: generation uses the sim's seeded RNG, never `Math.random()`.
9. The dev gallery shows the backdrop both still and animated.

## Acceptance criteria

- [ ] The sign-in and sign-up pages show twinkling stars, drifting dust, rare shooting stars and a turning planet with clouds.
- [ ] Under reduced motion, nothing moves.
- [ ] The scene is identical across loads, and existing sign-in and sign-up tests pass.
- [ ] Animation doesn't cause layout work: only transforms and opacity change.

## Test plan

**Automated:**
- Unit tests: the seeded layers (twinkle, dust, streaks, continents, clouds) are the same for the same seed and within their ranges.
- A component test that `animated` adds the moving layers and that without it the starfield is unchanged.
- A style test that the backdrop's CSS turns its animations off under reduced motion.

**Manual:**
- Browser: open the sign-in page and watch for a minute; screenshots still and moving; turn on reduced motion and check that nothing moves.

## Out of scope

- Animating other pages or the HUD.

## Notes

Keep the number of animated elements modest (a few hundred at most) so low-end laptops stay smooth.
