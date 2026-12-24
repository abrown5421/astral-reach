# 0111 — Dev sign-in routes answer only this machine

Status: Accepted
Date: 2026-12-23
Area: Technical
Builds on: [0051](0051-dev-workflow-and-testing.md) (dev tools in local and test only), [0053](0053-in-house-auth-and-age-limit.md) (in-house auth)

## Context
AR-0039 puts every dev route behind the dev tools guard and asks that dev routes still need a signed-in account, so a local API on a shared network isn't wide open. Four dev routes are how a developer gets signed in at all: `POST /api/dev/token`, `POST /api/dev/sign-in`, `POST /api/dev/sign-up`, and `GET /api/dev/outbox` (which shows verification and reset links). They can't require a session without becoming useless.

## Decision
- **Those four routes answer only requests from the same machine**: the TCP connection's address must be loopback (IPv4 `127.0.0.0/8`, IPv6 `::1`, or loopback mapped into IPv6). Anything else gets 403 `NOT_ALLOWED` with `details.reason` `NOT_LOOPBACK`.
- The check reads the socket address, never `X-Forwarded-For`, so a forged header can't pass it.
- **Every other dev route needs a caller**: an access token, or the dev Commander header, which works only while dev tools are on.
- All of this applies only while dev tools are on (`DEV_TOOLS`, local and test). Staging and production refuse to start with them on.

## Alternatives considered
- **Bind the local API to 127.0.0.1:** nothing on the network could reach it, but neither could the developer's own phone or another device when testing.
- **Leave the four routes open:** anyone on the same network could mint a dev token while the API runs.

## Consequences
- Postman and API tests on the developer's machine keep working unchanged.
- Reaching a local API from another device works for everything except minting sessions; sign in there through the real sign-in routes.
