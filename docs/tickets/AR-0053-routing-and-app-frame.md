# AR-0053 — Routing and app frame

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0050](done/AR-0050-base-ui-components.md), [AR-0052](done/AR-0052-api-client.md) |
| Canon | [0092](../lore/decisions/0092-web-client-conventions.md), [0052](../lore/decisions/0052-authentication-and-accounts.md) |
| Branch | `feat-ar-0053-routing-and-app-frame` |
| PR | |

## Context

The app has a signed-out area, a signed-in area with galaxy selection, and the HUD for one galaxy.

## Requirements

1. Routes with React Router: sign-in and sign-up, account pages, "my galaxies", and the HUD at `/galaxy/:id`.
2. Signed-out players are sent to sign-in and returned where they were afterward.
3. "My galaxies" lists the account's Commanders and galaxies (from the profile, AR-0035); joining galaxies arrives in E09.
4. Below about 1280 pixels wide, show a polite notice that the game is built for desktop and laptop screens (0092), with a way to continue anyway.
5. A not-found page.
6. Meets the accessibility baseline in [0092](../lore/decisions/0092-web-client-conventions.md): keyboard use with visible focus, WCAG AA contrast, reduced motion respected, no meaning by color alone.

## Acceptance criteria

- [ ] Routes and redirects work.
- [ ] The small-screen notice appears below the threshold.
- [ ] Galaxies list from the profile.

## Test plan

**Automated:**
- Component tests for redirects and the notice.

**Manual:**
- Browser: run the web app locally against the local API and check the screens described.

## Out of scope

- Joining galaxies (E09).

## Notes

Page titles change per route for screen readers and browser history.
