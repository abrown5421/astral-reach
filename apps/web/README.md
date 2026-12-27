# apps/web

The browser client ([0001](../../docs/lore/decisions/0001-browser-2d-client.md), [0092](../../docs/lore/decisions/0092-web-client-conventions.md)): React, Vite, Redux Toolkit and RTK Query, with React Router. It shows views and sends commands; it never runs the sim to change state (CLAUDE.md architecture rule 3), and lint refuses the sim functions that would.

## Running it

1. Start the API: `npm run api` (port 3000 by default).
2. Start the web app: `npm run web`, then open <http://localhost:5173>.

The page says whether it reached the API ("Connected to the API: not signed in." until the sign-in screens exist).

**The browser talks to one site** ([0091](../../docs/lore/decisions/0091-no-custom-domain-yet.md)): the app calls the API at `/api` on its own address. Locally the Vite dev server forwards `/api` to `http://localhost:3000`, so the refresh cookie is first-party. To use an API on another port, set `WEB_API_PROXY` in the shell, e.g. `WEB_API_PROXY=http://localhost:3011 npm run web`. On Render the static site's rewrite does the same (AR-0060).

## Layout

| Path              | What                                                                                     |
| ----------------- | ---------------------------------------------------------------------------------------- |
| `src/main.tsx`    | The entry: the store, the router and `App`. Kept small.                                  |
| `src/settings.ts` | Build-time settings through Vite's `import.meta.env`; the API base is `/api`.            |
| `src/app/`        | The store (`makeStore`), the RTK Query API slice (`api`) and the routes (`App`).         |
| `src/<area>/`     | Features by area (auth, hud, maps, dev); each adds endpoints with `api.injectEndpoints`. |
| `vite.config.ts`  | Vite and Vitest: the `/api` forward, jsdom for tests.                                    |

## Tests

Component tests use Vitest with React Testing Library and jsdom (`*.test.tsx` next to the code). Tests stub `fetch`; nothing reaches a real API. `npx nx run web:test` runs them.

## Targets

`lint`, `typecheck` (`tsc --noEmit`), `test` and `build` (`vite build` to `apps/web/dist`), plus `serve` (`npm run web`).
