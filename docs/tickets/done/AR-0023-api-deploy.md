# AR-0023 — API deploy

| Field | Value |
|-------|-------|
| Type | build |
| Epic | E02 API and persistence |
| Status | Done |
| Size | S |
| Depends on | [AR-0013](AR-0013-api-skeleton-and-config.md), [AR-0015](AR-0015-mongodb-layer.md) |
| Canon | [0031](../../lore/decisions/0031-hosting.md), [0051](../../lore/decisions/0051-dev-workflow-and-testing.md), [releases](../../procedures/releases.md) |
| Branch | `build-ar-0023-api-deploy` |
| PR | [#25](https://github.com/abrown5421/astral-reach/pull/25) |

## Context

Main is always deployable and Render deploys it on push. Before launch, the free tiers cost nothing; E37 moves to the paid instance.

## Requirements

1. Add a Render blueprint (`render.yaml`) for the API as a web service on the **free tier** before launch, building from the monorepo with Nx and running `apps/api`.
2. Health check path `/health`.
3. Document every environment variable and where it's set (Render dashboard only; never committed).
4. Document creating the Atlas M0 cluster, its database user and network access.
5. Deploys happen on push to main.
6. Note in the README that the free service sleeps when idle and that this is accepted before launch.

## Acceptance criteria

- [x] Pushing main deploys the API, and `/health` and `/ready` return 200 on the Render URL.
- [x] No secrets are in the repo.

## Test plan

**Automated:**
- CI validates that the blueprint file parses (if a simple check is available without new dependencies).

**Manual:**
- After the merge, open the Render URL's `/ready` and confirm 200.

## Out of scope

- The static site (E05).
- Paid instances, staging, backups, monitoring (E37).

## Notes

- From AR-0022: check that `req.ip` is the real client IP behind Render with the default `TRUST_PROXY_HOPS=1` (rate limits key on it). If Render adds more than one proxy, set the hop count in the service's environment.

Custom domains (needed for the refresh cookie, [0053](../../lore/decisions/0053-in-house-auth-and-age-limit.md)) are set up in E03 or E37; the deploy works on Render's default URL until then.
