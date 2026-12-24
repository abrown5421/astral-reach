# 0113 — Dev accounts, and the only password-free sign-in

Status: Accepted
Date: 2026-12-24
Area: Technical
Builds on: [0051](0051-dev-workflow-and-testing.md) (dev tools in local and test only), [0053](0053-in-house-auth-and-age-limit.md) (in-house auth), [0111](0111-dev-sign-in-routes-loopback-only.md) (dev sign-in routes answer only this machine)

## Context
AR-0044 asks for `POST /api/dev/sign-in-as`, which signs in a **dev account** without a password, refuses any other account even locally, and must be the only password-free sign-in in the codebase. Two dev routes from earlier tickets already signed in any active account without a password: `POST /api/dev/token` (AR-0025) and `POST /api/dev/sign-in` (AR-0026). Scenario loads (AR-0043) make dev accounts for their Commanders, and so do `npm run dev:galaxy` and `POST /api/dev/sign-up`.

## Decision
- **A dev account is an account flagged `dev`.** Scenario loads, `npm run dev:galaxy` and `POST /api/dev/sign-up` make them; nothing else does. They have no password or provider and exist only in local and test databases.
- **`POST /api/dev/sign-in-as` replaces `POST /api/dev/sign-in`**: the same full session (refresh cookie and access token), for dev accounts only.
- **`POST /api/dev/token` stays** (just an access token, handy in Postman) and also takes dev accounts only.
- Any other account gets 403 `NOT_ALLOWED` with `details.reason` `NOT_A_DEV_ACCOUNT`, even from this machine.
- **Dev accounts sign in no other way:** email and password sign-in refuses a dev account like a wrong password, even if one somehow had a password. Refreshing a dev account's session works like any other.
- These routes still answer only this machine (0111), and only while dev tools are on.

## Alternatives considered
- **Keep `/api/dev/sign-in` and add `sign-in-as` beside it:** two routes doing the same thing, and the old one would still sign in real accounts without a password.
- **Leave `/api/dev/token` open to every account:** walks of a real account could skip its password, but then dev tools could act as any player without their password, which AR-0044 rules out.

## Consequences
- Postman and tests that signed in ordinary accounts through the dev routes now use real sign-in, or dev accounts.
- Dev accounts made before the flag existed get it the next time `npm run dev:galaxy` or a scenario load touches them.
