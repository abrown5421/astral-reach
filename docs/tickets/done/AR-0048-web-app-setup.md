# AR-0048 — Web app setup

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Done |
| Size | M |
| Depends on | [AR-0038](AR-0038-same-origin-routing.md) |
| Canon | [0001](../../lore/decisions/0001-browser-2d-client.md), [0006](../../lore/decisions/0006-tech-stack.md), [0092](../../lore/decisions/0092-web-client-conventions.md), [0091](../../lore/decisions/0091-no-custom-domain-yet.md) |
| Branch | `feat-ar-0048-web-app-setup` |
| PR | [#50](https://github.com/abrown5421/astral-reach/pull/50) |

## Context

The browser client: React, Vite, Redux Toolkit and RTK Query, talking to the API on the same address (0091).

## Requirements

1. Set up `apps/web` with Vite, React and TypeScript in strict mode, wired into Nx targets (lint, typecheck, test, build).
2. A Redux Toolkit store with RTK Query ready for AR-0052.
3. Settings read at build time through Vite's environment handling; the API base is the relative path `/api`.
4. The Vite dev server forwards `/api` to the local API (0091), so cookies are first-party locally.
5. Component tests with Vitest, **React Testing Library and jsdom** (approved in 0092); a sample test.
6. Add **React Router** (approved in 0092).
7. The web app may import `packages/sim` (schemas, time helpers), never `apps/api`.
8. The web app never runs the sim to change state; it only shows views and sends commands ([CLAUDE.md](../../../CLAUDE.md) architecture rule 3).

## Acceptance criteria

- [x] The app starts locally and reaches the API through `/api`.
- [x] Lint, typecheck, test and build pass in CI.
- [x] The sample component test passes.

## Test plan

**Automated:**
- The sample component test.

**Manual:**
- Browser: run the web app locally against the local API and check the screens described.

## Out of scope

- Screens (later tickets).

## Notes

Keep the app's entry small; features live in folders by area (auth, hud, maps, dev).

Built with: React 19, Redux Toolkit 2 with `react-redux`, React Router 8; dev only: `@vitejs/plugin-react`, React Testing Library with `@testing-library/user-event`, jsdom and `eslint-plugin-react-hooks`. The home page checks the connection with `GET /api/me` (an answer in the API's error shape proves `/api` reached it). Lint refuses the sim functions that change state in `apps/web`. `npm run web` starts it; `WEB_API_PROXY` points the forward at another local API.
