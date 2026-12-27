# AR-0044 — "Sign in as" for dev accounts

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E04 Dev tools |
| Status | Done |
| Size | S |
| Depends on | [AR-0043](AR-0043-loading-scenarios.md), [AR-0026](AR-0026-refresh-tokens.md) |
| Canon | [0051](../../lore/decisions/0051-dev-workflow-and-testing.md), [CLAUDE.md](../../../CLAUDE.md) dev tools, [0053](../../lore/decisions/0053-in-house-auth-and-age-limit.md) |
| Branch | `feat-ar-0044-sign-in-as-dev-accounts` |
| PR | [#45](https://github.com/abrown5421/astral-reach/pull/45) |

## Context

Testing two Commanders meeting means switching between them quickly. Dev accounts sign in without passwords, locally only.

## Requirements

1. `POST /api/dev/sign-in-as`: takes a dev account ID and issues normal access and refresh tokens (AR-0025, AR-0026).
2. Refused for non-dev accounts, even locally.
3. Every route here sits under `/api/dev/` behind the dev tools guard (AR-0039).
4. Dev accounts can't sign in any other way.

## Acceptance criteria

- [x] A dev account gets working tokens.
- [x] A normal account is refused.
- [x] The route is 404 with dev tools off.

## Test plan

**Automated:**
- API tests for each case.

**Manual:**
- Postman: sign in as two scenario Commanders in turn and read each view.

## Out of scope

- The account switcher in the debug panel (E05).

## Notes

This is the only password-free sign-in in the codebase; keep it inside the dev router.

Built with ([0113](../../lore/decisions/0113-dev-accounts-and-password-free-sign-in.md)): `sign-in-as` replaces `POST /api/dev/sign-in`; `POST /api/dev/token` stays for Postman, and both take dev accounts only (403 `NOT_A_DEV_ACCOUNT` otherwise). Dev sign-up makes dev accounts, and email and password sign-in refuses them. A `two-commanders` scenario gives the walk two Commanders to switch between.
