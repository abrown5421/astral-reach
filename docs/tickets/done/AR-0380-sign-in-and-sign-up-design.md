# AR-0380 — Sign-in and sign-up design

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Done |
| Size | M |
| Depends on | [AR-0379](AR-0379-emblem-and-pre-game-bar.md), [AR-0054](AR-0054-sign-up-and-sign-in-screens.md) |
| Canon | [0092](../../lore/decisions/0092-web-client-conventions.md); the visual identity decision (AR-0377) |
| Branch | `feat-ar-0380-sign-in-and-sign-up-design` |
| PR | [#91](https://github.com/abrown5421/astral-reach/pull/91) |

## Context

The sign-in and sign-up pages are the first thing a player sees. The design round chose a split layout over a drawn starfield.

## Requirements

1. Split layout: the emblem, the ASTRAL REACH wordmark and the tagline "Explore • Expand • Endure" over the starfield at the left; the form in a clipped steel panel at the right. Below about 1280 pixels wide the two stack (0092's small-screen notice still applies).
2. A starfield drawn in code (SVG) from a fixed seed with faint haze; no image assets, no `Math.random()`. It is decoration only: hidden from screen readers and still under reduced motion.
3. Hybrid voice: in-world headings ("Commander authentication", "Enlistment"), plain control labels ("Sign in", "Create account").
4. Behavior, validation and messages are unchanged.

## Acceptance criteria

- [x] Sign-in and sign-up render in the split layout and still work end to end.

## Test plan

**Automated:**
- The starfield is the same for the same seed; existing sign-in and sign-up tests pass.

**Manual:**
- Headless sign-up, reload and sign-in, with screenshots.

## Out of scope

- Google and Discord buttons (AR-0031, AR-0032).

## Notes

Part of the Cold Steel design epic (design round of 2026-12-28).

Built with: Sign-in and sign-up now use a split layout (`AuthFrame`): the emblem, the Orbitron wordmark and the tagline over a seeded SVG starfield with a planet horizon at the left, and the form in a cut-corner steel panel at the right. Each form keeps its plain heading under an in-world kicker ("Commander authentication", "Enlistment"), the hybrid voice from the design round. The starfield uses the sim's seeded RNG with a fixed seed and new atmosphere tokens. Below 1280 px the existing small-screen notice comes first; after "Continue anyway", narrow windows stack the two halves.
