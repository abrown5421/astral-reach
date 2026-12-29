# 0123 — A living sign-in backdrop

Status: Accepted, amended by [0124](0124-radial-dust-and-sound-files.md) (the dust moves radially)
Date: 2026-12-29
Area: Design
Amends: [0118](0118-cold-steel-visual-identity.md) (its motion rule, for the sign-in backdrop only)

## Context
The sign-in and sign-up pages show a still starfield with a planet's horizon (AR-0380). On 2026-12-29 the developer asked for movement to make them visually stunning, such as twinkling stars, moving space dust, or continents on the planet turning slowly. They left the design to Claude. 0118's motion rule ("calm: short transitions") has no place for an ambient, looping backdrop.

## Decision
- **The sign-in backdrop moves, slowly.** Only the starfield behind the sign-in and sign-up pages; the rest of the interface keeps 0118's motion rule.
  - **Twinkling:** about a quarter of the stars dim and brighten, each at its own pace (seconds, not flashes).
  - **Space dust:** faint motes drift along the dust band, each taking about a minute to cross.
  - **Shooting stars:** a rare streak, about one every 20 seconds.
  - **The planet turns:** continents and a cloud layer, both seeded, scroll slowly across the planet's lit face, the clouds a little faster than the land. Its atmosphere's glow breathes slowly.
- **Calm, not busy.** Nothing moves fast enough to pull the eye from the form. Every movement loops without a visible seam.
- **Built like the starfield:** drawn in code as SVG from the fixed seed with the sim's seeded RNG, animated with CSS transforms and opacity only. No images, no script running each frame, no new dependency.
- **Colors** come from the Cold Steel palette through tokens (0118); land and clouds get their own tokens.
- **Reduced motion** shows the same scene, still.

## Alternatives considered
- **A canvas animation driven by script:** smoother particle effects, but it runs every frame and is harder to keep calm and accessible.
- **A video or animated image:** needs an asset and doesn't follow the seed.
- **One effect only (just twinkling):** the developer asked for something stunning; the layers together give depth.

## Consequences
- AR-0399 builds it, as an addition to E05.
- The dev gallery shows the backdrop still and moving.
