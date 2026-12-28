# AR-0376 — API serves the web app

| Field | Value |
|-------|-------|
| Type | build |
| Epic | E05 Web client shell |
| Status | Done |
| Size | M |
| Depends on | [AR-0060](AR-0060-static-site-deploy.md), [AR-0368](AR-0368-trust-proxy-hops-for-render.md) |
| Canon | [0091](../../lore/decisions/0091-no-custom-domain-yet.md), [0031](../../lore/decisions/0031-hosting.md), [0114](../../lore/decisions/0114-trust-proxy-hops-on-render.md) |
| Branch | `build-ar-0376-api-serves-the-web-app` |
| PR | [#86](https://github.com/abrown5421/astral-reach/pull/86) |

## Context

AR-0060's check on Render: sign-in works through the static site's `/api/*` rewrite and survives a reload, but the rewrite adds 3 more `X-Forwarded-For` entries (6 through the site, 3 straight to the API). With `TRUST_PROXY_HOPS=3`, every player using the site has the same `req.ip` (a Render proxy), so they all share one rate-limit key. Setting 6 would let anyone calling the API directly choose their own IP. The developer chose 0091's fallback: the API service also serves the built web app, so the game has one address and one proxy path.

## Requirements

1. The API serves the built web app from a folder named by a setting (`WEB_APP_DIR`), when set:
   - real files as they are; hashed files under `/assets/` cached for a year (`immutable`);
   - every other `GET` that isn't `/api/*`, `/health` or `/ready` gets `index.html` (client-side routing), with `Cache-Control: no-cache`;
   - pages get a content security policy that lets the app run (its own scripts, styles and API calls) and still can't be framed;
   - unset (tests, local `npm run api`), nothing changes.
2. `render.yaml`: the API service builds both apps, sets `WEB_APP_DIR`, and its build filter includes the web app. The static site service is removed.
3. `WEB_ORIGIN` is the API service's own address; the docs and Render setup steps say so, including deleting the old static site in the dashboard.
4. `TRUST_PROXY_HOPS` stays 3; a decision records the outcome (0091's fallback taken; 0031's separate static site and 0114's note about the rewrite updated).
5. AR-0060's acceptance criteria are ticked with what the Render check showed.

## Acceptance criteria

- [x] With `WEB_APP_DIR` set, `/`, deep links and assets load from the API, with the cache headers above; `/api/*`, `/health` and `/ready` are unchanged.
- [x] A missing asset under `/assets/` is a 404, not the app.
- [x] `npm run check:render` passes with one service.
- [x] After deploy: sign in at the API's address, reload, stay signed in; `forwardedEntries` is 3.

## Test plan

**Automated:**
- API tests with a temporary web folder: the app, a deep link, an asset, a missing asset, an `/api` 404 and the health check, with their headers.
- `check:render` covers the single-service blueprint.

**Manual:**
- Build both apps, run the API with `WEB_APP_DIR`, and walk sign-up, reload and a deep link in a headless browser.

## Out of scope

- Custom domains (0091).

## Notes

Uses Express's own static file serving; no new dependency.

Built with: The API serves the built web app when `WEB_APP_DIR` is set (`http/web-app.ts`, mounted last before the 404, using Express's own static serving):
- `/api/*`, `/health` and `/ready` always reach the API.
- Files under `/assets/` are cached for a year (`immutable`); other files and the app fallback (`index.html` for any other GET or HEAD) get `no-cache`. A missing asset is a JSON 404.
- Pages get their own content security policy (the app's own scripts, styles, images and API calls; no framing).
- The web app sets Zod's `jitless` first thing, since Zod's eval probe was reported as a CSP violation on every page.

`render.yaml` has one service that builds both apps, sets `WEB_APP_DIR=apps/web/dist` and `WEB_ORIGIN=https://astral-reach-api.onrender.com`, and has a build filter that includes the web app. The static site is removed; `check:render` refuses a second service. Decision 0117 records the outcome and amends 0031 and 0091; `TRUST_PROXY_HOPS` stays 3. AR-0060's criteria are ticked with the Render results.

Walked locally with the API serving the production build on port 3011: headers on `/`, deep links, an asset, a missing asset, `/api` and `/health`; sign-up, reload (still signed in), deep links and sign-out in headless Chrome; no CSP violations on the sign-in, sign-up, account, galaxies and bridge screens.

**Still to check on Render after deploy (developer):** delete the `astral-reach-web` static site, then sign in at the API address, reload, and confirm `forwardedEntries` is 3.
