# AR-0053 — Routing and app frame

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Done |
| Size | S |
| Depends on | [AR-0050](AR-0050-base-ui-components.md), [AR-0052](AR-0052-api-client.md) |
| Canon | [0092](../../lore/decisions/0092-web-client-conventions.md), [0052](../../lore/decisions/0052-authentication-and-accounts.md) |
| Branch | `feat-ar-0053-routing-and-app-frame` |
| PR | [#58](https://github.com/abrown5421/astral-reach/pull/58) |

## Context

The app has a signed-out area, a signed-in area with galaxy selection, and the HUD for one galaxy.

## Requirements

1. Routes with React Router: sign-in and sign-up, account pages, "my galaxies", and the HUD at `/galaxy/:id`.
2. Signed-out players are sent to sign-in and returned where they were afterward.
3. "My galaxies" lists the account's Commanders and galaxies (from the profile, AR-0035); joining galaxies arrives in E09.
4. Below about 1280 pixels wide, show a polite notice that the game is built for desktop and laptop screens (0092), with a way to continue anyway.
5. A not-found page.
6. Meets the accessibility baseline in [0092](../../lore/decisions/0092-web-client-conventions.md): keyboard use with visible focus, WCAG AA contrast, reduced motion respected, no meaning by color alone.

## Acceptance criteria

- [x] Routes and redirects work.
- [x] The small-screen notice appears below the threshold.
- [x] Galaxies list from the profile.

## Test plan

**Automated:**
- Component tests for redirects and the notice.

**Manual:**
- Browser: run the web app locally against the local API and check the screens described.

## Out of scope

- Joining galaxies (E09).

## Notes

Page titles change per route for screen readers and browser history.

Built with: paths in `src/app/paths.ts`; `RequireSession` (signed-in area: waits while the session is restored, then sends signed-out players to sign-in with `{from}` in the location state, page, query and hash) and `RequireSignedOut` (sign-in and sign-up send signed-in players to my galaxies); `returnPath` accepts only paths inside the app. `AppFrame` (app name, "My galaxies" and "Account" links; the current page is marked by weight and underline, not color alone) and `PublicFrame`; the HUD route has its own frame (AR-0056). My galaxies reads `GET /api/me` through a new `profile` query (tag `Profile`), validated in dev builds. `SmallScreenGate` below 1280 px, with "Continue anyway" kept in session storage for the tab. `usePageTitle` on every screen. The old home connection check and `SessionRedirect` are gone: the guard covers an ended session. Sign-in, sign-up, account and HUD pages are placeholders for AR-0054, AR-0055 and AR-0056. Walked in headless Edge against the local API with the `two-commanders` scenario.
