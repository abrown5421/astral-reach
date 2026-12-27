# AR-0038 — Same-origin routing

| Field | Value |
|-------|-------|
| Type | build |
| Epic | E03 Accounts and auth |
| Status | Done |
| Size | S |
| Depends on | [AR-0026](AR-0026-refresh-tokens.md), [AR-0023](AR-0023-api-deploy.md) |
| Canon | [0091](../../lore/decisions/0091-no-custom-domain-yet.md), [0053](../../lore/decisions/0053-in-house-auth-and-age-limit.md) |
| Branch | `build-ar-0038-same-origin-routing` |
| PR | [#37](https://github.com/abrown5421/astral-reach/pull/37) |

## Context

Without a custom domain (0091), the browser must reach the API through the web app's own address so the refresh cookie stays first-party.

## Requirements

1. Mount every API route under `/api`.
2. Document and test the local setup: the Vite dev server forwards `/api` to the local API (the Vite config itself lands in E05; this ticket supplies the settings and docs).
3. Prepare the Render rewrite rule (`/api/*` → the API service) for the static site blueprint in E05, and confirm Render supports it. If it doesn't, document the fallback from 0091 (the API also serves the built web app) and open a follow-up ticket.
4. Cookie settings follow 0091: host-only, `Secure` on HTTPS, `SameSite=Strict`, path `/api/auth`.

## Acceptance criteria

- [x] All routes live under `/api`.
- [x] The rewrite approach is confirmed, or the fallback documented with a follow-up ticket.
- [x] Cookies work through the same-origin route in an API test that mimics it.

## Test plan

**Automated:**
- API tests calling through the `/api` prefix.

**Manual:**
- Once E05 deploys the static site: sign in on the Render address and refresh the page to confirm the session persists.

## Out of scope

- Buying a domain (not planned; 0091).

## Notes

`/health` and `/ready` stay at the root: Render's health checker calls the service directly, and they aren't browser routes. Render's docs confirm a rewrite may point at a full URL; how it carries POST bodies and cookies can only be tested once the static site exists, so AR-0060 carries that check and 0091's fallback.


If a domain is bought later, the same setup works on it unchanged.
