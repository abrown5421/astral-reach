# AR-0036 — Roles and admin guard

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E03 Accounts and auth |
| Status | Done |
| Size | S |
| Depends on | [AR-0025](AR-0025-access-tokens.md) |
| Canon | [0087](../../lore/decisions/0087-chat-safety.md) (86e), [0051](../../lore/decisions/0051-dev-workflow-and-testing.md) |
| Branch | `feat-ar-0036-roles-and-admin-guard` |
| PR | [#36](https://github.com/abrown5421/astral-reach/pull/36) |

## Context

The Moderation Queue and other admin tools need an admin role, separate from the dev tools that production refuses.

## Requirements

1. Roles: `player` (default) and `admin`, carried in the access token and checked against the account.
2. A route guard for admin-only endpoints: 403 for others.
3. A one-off script in `tools/` to grant or remove the admin role by account ID; there's no endpoint for it.
4. Admin actions are logged with the admin's account ID.

## Acceptance criteria

- [x] Admin routes refuse players and allow admins.
- [x] The script grants and removes the role.
- [x] Admin actions appear in logs.

## Test plan

**Automated:**
- API tests for the guard.

**Manual:**
- Run the script locally on a test account and call a test admin route.

## Out of scope

- The admin area and its tools (E25).

## Notes

The script needs the API's account store, so it lives in `apps/api/src/admin/admin-role.ts` and runs as `npm run admin:role` (like `npm run dev:galaxy`), rather than as a standalone file in `tools/`.


Admin tools exist in production (unlike dev tools), so they must be built as carefully as player endpoints.
