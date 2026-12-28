# AR-0379 — Emblem, favicon and pre-game bar

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Done |
| Size | S |
| Depends on | [AR-0378](AR-0378-cold-steel-ui-parts.md), [AR-0053](AR-0053-routing-and-app-frame.md) |
| Canon | [0092](../../lore/decisions/0092-web-client-conventions.md); the visual identity decision (AR-0377) |
| Branch | `feat-ar-0379-emblem-and-pre-game-bar` |
| PR | [#90](https://github.com/abrown5421/astral-reach/pull/90) |

## Context

The emblem is the game's logo and A.R.I.'s seal. It belongs in the browser tab and on every screen before a galaxy.

## Requirements

1. Emblem assets in the sizes the app needs (bar, sign-in hero, dispatch seal), optimized, from the developer's file.
2. A favicon set (ICO and PNG sizes, Apple touch icon) linked from `index.html`.
3. The signed-in frame outside a galaxy gets a slim steel bar: emblem and ASTRAL REACH wordmark (Orbitron) at the left, navigation and sign-out at the right. Pages without a session that aren't sign-in or sign-up (verify email, reset password) show the same bar without navigation.

## Acceptance criteria

- [x] The tab shows the emblem; the bar shows on My galaxies and Account with the active page marked by more than color.

## Test plan

**Automated:**
- Frame tests for the bar's brand, navigation and sign-out.

**Manual:**
- Headless screenshots of My galaxies and Account.

## Out of scope

- The sign-in and sign-up layout (AR-0380).

## Notes

Part of the Cold Steel design epic (design round of 2026-12-28).

Built with: The emblem is the tab icon: `favicon.ico` (16, 32 and 48 px), a 32 px PNG, a 192 px PNG and an Apple touch icon on Vacuum 950, all in `apps/web/public/` and linked from `index.html` with a theme color.
- Signed-in pages outside a galaxy get the slim steel bar: the emblem and the ASTRAL REACH wordmark in Orbitron (a link home), uppercase Oxanium navigation (the current page marked by weight and an underline), and sign-out, with a brushed-steel bottom edge over a 90% overlay.
- Verify-email and reset-password show the bar without navigation. Sign-in and sign-up still use it until AR-0380 gives them their own layout.

Walked in headless Chrome: My galaxies and Account signed in through a dev scenario, with no console errors. The dev server serves `/favicon.ico`, and the production build includes the icons.
