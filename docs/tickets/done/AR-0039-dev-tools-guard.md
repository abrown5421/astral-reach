# AR-0039 — Dev tools guard

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E04 Dev tools |
| Status | Done |
| Size | S |
| Depends on | [AR-0013](AR-0013-api-skeleton-and-config.md) |
| Canon | [0051](../../lore/decisions/0051-dev-workflow-and-testing.md), [CLAUDE.md](../../../CLAUDE.md) dev tools, shared-galaxy rule 1 |
| Branch | `feat-ar-0039-dev-tools-guard` |
| PR | [#38](https://github.com/abrown5421/astral-reach/pull/38) |

## Context

Dev tools exist only in local and test builds. Production (and staging) must refuse them completely, or the one-clock rule for everyone breaks.

## Requirements

1. Add a `DEV_TOOLS` setting (on or off) to the API settings (AR-0013).
2. At startup, if `DEV_TOOLS` is on and `APP_ENV` is `staging` or `production`, the API refuses to start with a clear message.
3. A router for `/api/dev/*` that is only mounted when dev tools are on; when off, those paths return 404 like any unknown route.
4. Dev routes still require a signed-in account (or the dev header in `test`), so a local machine on a shared network isn't wide open.
5. Log a clear warning at startup when dev tools are on.

## Acceptance criteria

- [x] Dev routes respond in `local` and `test` with the flag on.
- [x] With the flag off, they return 404.
- [x] The API refuses to start with the flag on in `staging` or `production`.

## Test plan

**Automated:**
- API tests for each environment and flag combination.

**Manual:**
- Start the API locally with the flag on and off and call a dev route.

## Out of scope

- Individual dev tools (later tickets).

## Notes

Decision [0111](../../lore/decisions/0111-dev-sign-in-routes-loopback-only.md): the dev routes that hand out sessions (`token`, `sign-in`, `sign-up`, `outbox`) can't require a signed-in account, so they answer only requests from this machine. `DEV_TOOLS` defaults to on in local and test and off elsewhere, so existing `.env` files keep working.


The production build should not depend on the flag being off alone: the startup refusal is the real guard.
