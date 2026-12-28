# AR-0060 — Static site deploy

| Field | Value |
|-------|-------|
| Type | build |
| Epic | E05 Web client shell |
| Status | Done |
| Size | S |
| Depends on | [AR-0048](AR-0048-web-app-setup.md), [AR-0023](AR-0023-api-deploy.md), [AR-0038](AR-0038-same-origin-routing.md) |
| Canon | [0031](../../lore/decisions/0031-hosting.md), [0091](../../lore/decisions/0091-no-custom-domain-yet.md), [releases](../../procedures/releases.md) |
| Branch | `build-ar-0060-static-site-deploy` |
| PR | [#67](https://github.com/abrown5421/astral-reach/pull/67) |

## Context

The web app deploys to a Render static site on push, reaching the API through the same address (0091).

## Requirements

1. Add the static site to the Render blueprint: build `apps/web` with Nx and publish the output.
2. A rewrite rule sending `/api/*` to the API service (0091), as prepared in AR-0038. If Render can't do it, apply 0091's fallback (the API serves the built app) and record the outcome.
3. A fallback rule so every other path loads the app (client-side routing).
4. Cache headers: long-lived for hashed assets, none for `index.html`.

## Acceptance criteria

- [x] Pushing main deploys the site.
- [x] Sign-in works on the Render address and survives a reload.
- [x] Deep links load the app.

## Test plan

**Automated:**
- None beyond CI build.

**Manual:**
- After merge: open the Render address, sign up, reload, and confirm you stay signed in.

## Out of scope

- Custom domains (0091).

## Notes

AR-0038 prepared the `/api/*` rewrite rule (see the API README, "Same-origin routing"). Render's docs allow a full-URL rewrite destination but don't describe POST bodies, `Set-Cookie` or forwarded IPs, so this ticket's manual test confirms them: sign in, refresh the page, the session persists, and the API sees the client's IP (adjust `TRUST_PROXY_HOPS` if the rewrite adds a hop). If it fails, use 0091's fallback and open a ticket for it.


Free tier before any launch (decided in E02 planning).

Built with: `render.yaml` gains the `astral-reach-web` static site, deployed from main once CI passes.
- Build: `npm ci --include=dev && npx nx run web:build`, with `SKIP_INSTALL_DEPS`. It publishes `./apps/web/dist`.
- `buildFilter`: the app, the sim and the build setup.
- Routes: `/api/*` is rewritten to `https://astral-reach-api.onrender.com/api/*`, then `/*` falls back to `/index.html`. Render serves real files before any rule.
- Headers: `/*` gets `Cache-Control: no-cache`, and `/assets/*` gets `public, max-age=31536000, immutable`. Every path also gets `nosniff`, `Referrer-Policy: same-origin` and `X-Frame-Options: DENY`.
- `npm run check:render` now checks each service on its own, including the static site's fields, the rewrite order and the cache headers.
- The production build was walked locally through Vite preview, which forwards `/api` and falls back to the app like the Render rules:
  - sign-up through `/api` on the same address;
  - still signed in after a reload;
  - deep links to `/account` and `/galaxy/…/bridge`;
  - `/dev/map` absent;
  - sign-out.

**Not yet confirmed on Render:** the three acceptance criteria are unticked until the first deploy is checked. That check needs the owner's Render dashboard, and the API deploy needs `ACCESS_TOKEN_SIGNING_KEY` set first. The steps are in apps/api/README.md, Render setup step 5:
- sign up, reload and stay signed in through the rewrite;
- deep links load the app;
- `curl -I` shows the cache headers (if overlapping rules merge, narrow the page rule);
- `forwardedEntries` matches `TRUST_PROXY_HOPS`.

If the rewrite can't carry the session, 0091's fallback (the API serves the app) gets its own ticket.

**Checked on Render (2026-12-28):** the site deployed from main; `/` and `/account` answered 200 with `no-cache`, and assets `public, max-age=31536000, immutable` only. Sign-in through the rewrite worked and survived a reload, and a sign-in POST from another origin was refused (403). But the rewrite added 3 `X-Forwarded-For` entries (6 through the site, 3 direct), so every player would have shared one rate-limit key. The developer chose 0091's fallback: [AR-0376](../AR-0376-api-serves-the-web-app.md) has the API serve the app and removes the static site ([0117](../../lore/decisions/0117-api-serves-the-web-app.md)).
