# apps/web

The browser client ([0001](../../docs/lore/decisions/0001-browser-2d-client.md), [0092](../../docs/lore/decisions/0092-web-client-conventions.md)): React, Vite, Redux Toolkit and RTK Query, with React Router. It shows views and sends commands; it never runs the sim to change state (CLAUDE.md architecture rule 3), and lint refuses the sim functions that would.

## Running it

1. Start the API: `npm run api` (port 3000 by default).
2. Start the web app: `npm run web`, then open <http://localhost:5173>.

`/` goes to sign-in, or to "My galaxies" once signed in.

**The browser talks to one site** ([0091](../../docs/lore/decisions/0091-no-custom-domain-yet.md)): the app calls the API at `/api` on its own address. Locally the Vite dev server forwards `/api` to `http://localhost:3000`, so the refresh cookie is first-party. To use an API on another port, set `WEB_API_PROXY` in the shell, e.g. `WEB_API_PROXY=http://localhost:3011 npm run web`. On Render the API serves the app itself, so `/api` is on the same address (AR-0376).

## Screens and routes

| Path                                   | Screen                                                    | Area                                         |
| -------------------------------------- | --------------------------------------------------------- | -------------------------------------------- |
| `/`                                    | Redirects to sign-in or my galaxies                       |                                              |
| `/sign-in`, `/sign-up`                 | Sign-in and sign-up (AR-0054)                             | Signed out (`RequireSignedOut`, `AuthFrame`) |
| `/galaxies`                            | My galaxies: the account's Commanders, from `GET /api/me` | Signed in (`RequireSession`, `AppFrame`)     |
| `/account`                             | The account (AR-0055)                                     | Signed in, `AppFrame`                        |
| `/galaxy/:galaxyId`                    | The HUD at the Overview (AR-0056, AR-0381)                | Signed in, its own frame                     |
| `/galaxy/:galaxyId/:panelId`           | A panel's Focus                                           | Signed in, the HUD                           |
| `/galaxy/:galaxyId/:panelId/:detailId` | One of the panel's Detail views                           | Signed in, the HUD                           |
| anything else                          | Page not found                                            |                                              |

**Command Depths** (0119): the HUD's main area sits at one of three depths. The Overview shows a "Needs attention" list gathered from every panel, then one card per panel with its headline and shortcut. A panel's `render` is its Focus. Its `details` are its Detail views, and its `overview` gives its card's headline and attention items (`src/hud/panels.tsx`). A trail leads back up, and `0` returns to the Overview. Each depth sets its spacing and type through the `--depth-*` tokens, so screens get denser further down.

Paths live in `src/app/paths.ts`. A signed-out player sent to sign-in carries `{from}` in the location state, and sign-in returns there (`returnPath` accepts only paths inside the app). Each screen sets its page title with `usePageTitle`. Below 1280 pixels wide, `SmallScreenGate` shows a notice with "Continue anyway" (remembered for the tab).

## Layout

| Path              | What                                                                                     |
| ----------------- | ---------------------------------------------------------------------------------------- |
| `src/main.tsx`    | The entry: the store, the router and `App`. Kept small.                                  |
| `src/settings.ts` | Build-time settings through Vite's `import.meta.env`; the API base is `/api`.            |
| `src/app/`        | The store (`makeStore`), the RTK Query API slice (`api`) and the routes (`App`).         |
| `src/<area>/`     | Features by area (auth, hud, maps, dev); each adds endpoints with `api.injectEndpoints`. |
| `vite.config.ts`  | Vite and Vitest: the `/api` forward, jsdom for tests.                                    |

## Talking to the API

Every request goes through RTK Query and one base query (`src/app/base-query.ts`, AR-0052):

- **The access token lives only in memory** (the `session` slice of the store), never in local or session storage. The refresh token is the httpOnly cookie the browser sends to `/api/auth` by itself.
- **On a 401** the base query refreshes once (`POST /api/auth/refresh` with `X-Requested-With: astral-reach`) and retries. Requests that fail together share one refresh. If the refresh fails while signed in, the session ends and the signed-in area's guard (`RequireSession`) sends the player to `/sign-in`, which brings them back afterward. Endpoints where a 401 means something else (a wrong password) pass `extraOptions: { skipRefresh: true }`.
- **On load** `restoreSession` refreshes silently, so a reload keeps the player signed in.
- **Errors** reach screens as one `ApiError` (`src/app/api-error.ts`): the API's own code, message, details and request ID, parsed with the shared schema; anything else is `UNEXPECTED`, with the request ID from the `X-Request-Id` header when there is one. `isUnexpected` says when to show the request ID.
- **Response checks:** in dev builds, key responses (the Commander view, `src/galaxy/view-api.ts`) are parsed with their Zod schema; a mismatch is an `INVALID_RESPONSE` error. Production builds skip it.

New endpoints go in their area's folder with `api.injectEndpoints`.

## Styles

**The favicon set** (`public/`: `favicon.ico` at 16, 32 and 48 px, `favicon-32.png`, `icon-192.png`, and `apple-touch-icon.png` on Vacuum 950) is made from the same artwork and linked from `index.html` (AR-0379). **The slim bar** (`src/frame/AppFrame.tsx`) heads every page outside a galaxy except sign-in and sign-up: the emblem and wordmark (linking home) and **the account menu** (`src/frame/AccountMenu.tsx`, AR-0383, 0120), never a row of links. Signed out, the menu is a primary Sign in link (`ButtonLink`). Signed in, it's the player's Insignia (`src/brand/Insignia.tsx`, AR-0386: SVG drawn from the frame, field and symbol in `src/brand/insignia-parts.tsx`, colored with palette tokens, with fine detail dropped below 40 px; the initials form `src/brand/Avatar.tsx` until one is saved; players build it on the Account page with `src/account/InsigniaBuilder.tsx`, AR-0387 and AR-0391: starter parts open, earned parts locked with a corner lock, Save and Use initials only, and leaving drops unsaved changes), and it opens a `Sidebar` from the right with My galaxies, Account and a danger Sign out. The HUD's top bar uses the same menu. Below the bar, signed-in pages share one centered column (`--width-page`, AR-0382): the email warning, the page heading and the sections line up and are spaced by one gap; text fields inside stay at `--width-field`.

**The sign-in layout** (`src/frame/AuthFrame.tsx`, AR-0380) splits sign-in and sign-up: the emblem, the wordmark and the tagline (Explore • Expand • Endure) over a starfield at the left, the form in a cut-corner steel panel at the right; narrow windows stack them. The starfield (`src/brand/Starfield.tsx`) is an SVG drawn from the sim's seeded RNG with a fixed seed, so it's the same on every load and costs no image download. Each form keeps a plain heading ("Sign in", "Create an account") under a short in-world kicker ("Commander authentication", "Enlistment").

**The emblem** (`src/brand/Emblem.tsx`) is the developer's artwork (`brand-source/emblem.png`), cropped to its visible edges and saved as WebP at 64, 160 and 640 pixels wide; `Emblem` picks the smallest file that is sharp at twice the displayed size. To regenerate after the artwork changes, crop and resize with Pillow (`LANCZOS`, WebP quality 90).

Plain CSS Modules with CSS variables as design tokens (0092); no component library or CSS framework. The look is **Cold Steel** ([0118](../../docs/lore/decisions/0118-cold-steel-visual-identity.md)); the style guide is [docs/procedures/visual-standard.md](../../docs/procedures/visual-standard.md).

- `src/styles/tokens.css` holds every token in two layers: the color scales (steel, vacuum, gold, signals, Nutrillium) and the semantic tokens components use (`--color-bg-*`, `--color-text-*`, `--color-primary` for silver interaction, `--color-accent` for gold significance, borders, meaning colors, A.R.I., the Favor Tiers, the map), plus gradients, overlays, glows, spacing, type roles (`--font-display`, `--font-interface`, `--font-body`, `--font-data`), tracking, radii and motion. It's the only file with raw colors.
- `src/styles/fonts.css` loads Orbitron, Oxanium, IBM Plex Sans and IBM Plex Mono from `src/styles/fonts/` (WOFF2, SIL Open Font License; the license texts are beside them). Vite hashes them into `/assets/`, so they're cached for a year.
- `src/styles/global.css` sets the theme (the atmosphere gradient over Vacuum 950), base type (tracked uppercase headings in Oxanium, Plex Sans body), keeps focus visible everywhere (`:focus-visible`), and zeroes motion under `prefers-reduced-motion`.
- Component styles are `Name.module.css` next to the component and use only tokens. `styles.test.ts` fails on a raw color (hex, `rgb()`, named) in any component style or `.tsx`, and on a removed focus outline.
- `src/styles/contrast.ts` declares the color pairs the UI uses and resolves semantic tokens through the scales; the same test checks each pair meets WCAG AA (4.5:1 for text, 3:1 for outlines, the focus ring and large text).
- Meaning colors always come with an icon or a label, never color alone.
- **Token reference page:** <http://localhost:5173/dev/tokens> in dev builds shows every color by family, the type roles, and each pair's ratio. Dev pages under `/dev` are left out of production builds.

## Components

`src/ui/` holds the base components every screen is built from (AR-0050, restyled in Cold Steel by AR-0378), imported from `../ui`: `Button` (standard steel by default; primary for a screen's main action, exceptional gold for significant actions only, secondary, danger, ghost; disabled and busy), `TextField`, `NumberField`, `Select`, `Checkbox`, `Panel` (standard, framed with cut corners, exceptional gold), `Tabs`, `ConfirmDialog`, `Notice`, `ToastProvider` with `useToast`, `Table`, `AriDispatch` (an A.R.I. communication: the emblem as seal, reference, subject, body, "Response required"), thin-line `Icon`s, and `LoadingState`, `EmptyState`, `ErrorState`. Cut corners are drawn by clipped `::before`/`::after` layers, never by clipping the element, so focus outlines always show. Each works from the keyboard, is labeled for screen readers and uses only tokens; each has a test for both. Add a component only when two screens need it.

**Component gallery:** <http://localhost:5173/dev/gallery> in dev builds shows every component in each state.

## Game display widgets

`src/widgets/` (AR-0051) shows game values the same way everywhere:

- `Timer`: real time left and its game-time equivalent, ticking each second. It counts on **server time**: the view's `computedAt` (`asOf`) plus how long the browser says has passed since the view arrived (`receivedAt`), so a wrong browser clock can't end a timer early or late. At zero it calls `onDone` once (AR-0058 refetches the view).
- `GameDateDisplay`: "Year 3, month 4, day 12, 14:00" (0104: numbered months, 24-hour days).
- `Amount`: one rounding rule for every amount (whole numbers from 100 up, otherwise at most one decimal; grouped thousands), with a unit symbol ("kg") or words with a singular ("Medpac"/"Medpacs").
- `Range`: an `Estimate` that's exact, a span ("3–5 frigates"), a best guess ("likely frigates") or unknown. Uncertain values are italic and spoken in words.
- `EventList`: readouts and events, newest first, with game date, a tone icon and text (written elsewhere, E06).

Game-time conversions always go through the sim's time helpers; the web app never uses the time-scale ratio itself.

## Debug panel

Development builds have a debug panel on every screen (AR-0061, [0051](../../docs/lore/decisions/0051-dev-workflow-and-testing.md)): press the backquote key (`) or the "Debug" corner button. It talks to the dev routes under `/api/dev`, which only local and test APIs serve.

- Scenarios: load one, then sign in as one of its Commanders. Signed-out tools work too, so walks start here.
- Sign in as: the galaxy's dev accounts the panel has seen (remembered in the browser from scenario loads and resets), or any dev account ID.
- Galaxy: the one in the address bar, or picked from the dev galaxies. Then the clock (offset, server time, game date; skip 1 hour, 6 hours, 1 day or a custom amount of game or real time; reset), dev actions (a form for each registered dev action, built from its schema with `actionJsonSchema`), the raw galaxy state as collapsible JSON, and a galaxy reset (confirmed first).

`App.tsx` imports it lazily behind `import.meta.env.DEV`, so production builds leave it out. The `build` target runs `tools/check-web-bundle.mjs` after `vite build`, and fails if the output contains the panel's text or the dev API's paths.

## Tests

Component tests use Vitest with React Testing Library and jsdom (`*.test.tsx` next to the code). Tests stub `fetch`; nothing reaches a real API. `npx nx run web:test` runs them.

## Deploying

The API service `astral-reach-api` in [`render.yaml`](../../render.yaml) builds the web app and serves it at its own address (AR-0376, [0117](../../docs/lore/decisions/0117-api-serves-the-web-app.md), [0091](../../docs/lore/decisions/0091-no-custom-domain-yet.md)). A separate static site (AR-0060) was dropped because its `/api` rewrite added proxy hops. The service deploys from `main` once CI passes, when a change touches the app, the API, the sim or the build setup.

- The build runs `npx nx run-many -t build -p api web`; the API serves `apps/web/dist` (`WEB_APP_DIR`). Development pages (`/dev/*`) and dev-only panels aren't in it.
- `/api/*` is the API itself, so the refresh cookie stays first-party. Any other path without a file loads `index.html`, so deep links work.
- Cache headers: pages `no-cache` (always revalidated, so a deploy reaches players on their next load), `/assets/*` (content-hashed by Vite) cached for a year as `immutable`. Plus the API's security headers, with a content security policy that allows only the app's own scripts, styles and API calls (details: the API README, "Same-origin routing").
- To try a production build locally, either serve it from the API (the API README, "Same-origin routing") or run `npx vite preview apps/web --port 5173` with `WEB_API_PROXY` pointing at a local API (the preview server forwards `/api` like the dev server, and falls back to the app on unknown paths).
- The first deploy's checks are in the API README, [Render setup](../api/README.md#render-setup) step 5.

## Targets

`lint`, `typecheck` (`tsc --noEmit`), `test` and `build` (`vite build` to `apps/web/dist`, then the dev-code check above), plus `serve` (`npm run web`).
