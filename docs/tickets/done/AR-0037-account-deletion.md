# AR-0037 — Account deletion

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E03 Accounts and auth |
| Status | Done |
| Size | M |
| Depends on | [AR-0026](AR-0026-refresh-tokens.md), [AR-0036](AR-0036-roles-and-admin-guard.md) |
| Canon | [0052](../../lore/decisions/0052-authentication-and-accounts.md) (85h), [0053](../../lore/decisions/0053-in-house-auth-and-age-limit.md) |
| Branch | `feat-ar-0037-account-deletion` |
| PR | [#41](https://github.com/abrown5421/astral-reach/pull/41) |

## Context

Players can delete their accounts. Personal data goes; their changes to galaxies stay as shared history, and their Commanders go the way of inactive players.

## Requirements

1. `POST /api/me/delete` with re-authentication (password or a fresh provider sign-in): deletes email, display name, identities and settings; revokes all tokens; sets the status to `deleted`; keeps only the account ID record.
2. Each of the account's Commanders is marked **ownerless**; E09 makes ownerless Commanders dormant and subject to neglect decay.
3. An admin endpoint closes an account the same way (for confirmed underage reports, or bans), with a reason recorded.
4. A deleted or closed account can't sign in; its emails and identities become free to use again.
5. Deletion is final; the response says so, and the client asks for confirmation (E05).

## Acceptance criteria

- [x] Personal data is gone and tokens stop working.
- [x] Commanders are marked ownerless and remain in their galaxies.
- [x] Admins can close accounts with a reason.
- [x] The freed email can make a new account.

## Test plan

**Automated:**
- API tests for player deletion and admin closure.

**Manual:**
- Postman: create an account, delete it, try to sign in.

## Out of scope

- Dormancy and neglect decay (E09).
- Chat message handling ("[deleted]", E25).

## Notes

Decision [0112](../../lore/decisions/0112-system-actions-and-ownerless-commanders.md): Commanders are marked ownerless by the `mark-commander-ownerless` system action (galaxy document version 2 adds `ownerlessSince`). Re-authentication is the password for now; accounts without one get 403 `NO_PASSWORD` until Google and Discord sign-in (AR-0031, AR-0032) add provider re-authentication.


Galaxy history that names the Commander keeps the Commander's in-galaxy name; only account-level personal data is removed.
