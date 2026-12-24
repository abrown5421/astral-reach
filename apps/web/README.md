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

## Styles

Plain CSS Modules with CSS variables as design tokens (0092); no component library or CSS framework.

- `src/styles/tokens.css` holds every token: background layers, text, borders, meaning colors (danger, warning, success, A.R.I., the Favor Tiers), spacing, type, radii, shadows and motion. It's the only file with raw colors.
- `src/styles/global.css` sets the dark theme and base type, keeps focus visible everywhere (`:focus-visible`), and zeroes motion under `prefers-reduced-motion`.
- Component styles are `Name.module.css` next to the component and use only tokens. `styles.test.ts` fails on a raw color (hex, `rgb()`, named) in any component style or `.tsx`, and on a removed focus outline.
- `src/styles/contrast.ts` declares the color pairs the UI uses; the same test checks each meets WCAG AA (4.5:1 for text, 3:1 for outlines and the focus ring).
- Meaning colors always come with an icon or a label, never color alone.
- **Token reference page:** <http://localhost:5173/dev/tokens> in dev builds shows every color and each pair's ratio. Dev pages under `/dev` are left out of production builds.

## Components

`src/ui/` holds the base components every screen is built from (AR-0050), imported from `../ui`: `Button` (primary, secondary, danger, ghost; disabled and busy), `TextField`, `NumberField`, `Select`, `Checkbox`, `Panel`, `Tabs`, `ConfirmDialog`, `Notice`, `ToastProvider` with `useToast`, `Table`, and `LoadingState`, `EmptyState`, `ErrorState`. Each works from the keyboard, is labeled for screen readers and uses only tokens; each has a test for both. Add a component only when two screens need it.

**Component gallery:** <http://localhost:5173/dev/gallery> in dev builds shows every component in each state.

## Tests

Component tests use Vitest with React Testing Library and jsdom (`*.test.tsx` next to the code). Tests stub `fetch`; nothing reaches a real API. `npx nx run web:test` runs them.

## Targets

`lint`, `typecheck` (`tsc --noEmit`), `test` and `build` (`vite build` to `apps/web/dist`), plus `serve` (`npm run web`).
