# AR-0060 — Static site deploy

| Field | Value |
|-------|-------|
| Type | build |
| Epic | E05 Web client shell |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0048](AR-0048-web-app-setup.md), [AR-0023](done/AR-0023-api-deploy.md), [AR-0038](AR-0038-same-origin-routing.md) |
| Canon | [0031](../lore/decisions/0031-hosting.md), [0091](../lore/decisions/0091-no-custom-domain-yet.md), [releases](../procedures/releases.md) |
| Branch | `build-ar-0060-static-site-deploy` |
| PR | |

## Context

The web app deploys to a Render static site on push, reaching the API through the same address (0091).

## Requirements

1. Add the static site to the Render blueprint: build `apps/web` with Nx and publish the output.
2. A rewrite rule sending `/api/*` to the API service (0091), as prepared in AR-0038. If Render can't do it, apply 0091's fallback (the API serves the built app) and record the outcome.
3. A fallback rule so every other path loads the app (client-side routing).
4. Cache headers: long-lived for hashed assets, none for `index.html`.

## Acceptance criteria

- [ ] Pushing main deploys the site.
- [ ] Sign-in works on the Render address and survives a reload.
- [ ] Deep links load the app.

## Test plan

**Automated:**
- None beyond CI build.

**Manual:**
- After merge: open the Render address, sign up, reload, and confirm you stay signed in.

## Out of scope

- Custom domains (0091).

## Notes

Free tier before any launch (decided in E02 planning).
