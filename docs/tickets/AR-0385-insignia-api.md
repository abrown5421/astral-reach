# AR-0385 — Insignia API

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E38 Insignia |
| Status | Backlog |
| Size | M |
| Depends on | AR-0384 |
| Canon | [0120](../lore/decisions/0120-account-menu-and-insignia.md), [0052](../lore/decisions/0052-authentication-and-accounts.md) |
| Branch | `feat-ar-0385-insignia-api` |
| PR | — |

## Context

The Insignia belongs to the account (0120), so the account stores it, and the API lets the player change it.

## Requirements

1. `GET /api/me` includes the account's Insignia (or none) and its owned Insignia unlocks.
2. `PUT /api/me/insignia` takes an Insignia, validates it with `validateInsignia` against the account's unlocks, and stores it on the account document with its schema version; `DELETE` returns to the initials form.
3. Changes are rate limited like display-name changes.
4. Reads go through Zod and `normalizeInsignia` (architecture rule 8).
5. The Postman collection gets the new requests.

## Acceptance criteria

- [ ] A valid Insignia is saved and returned; an invalid or unowned part is refused with a field error.
- [ ] Accounts with no Insignia keep working unchanged.

## Test plan

**Automated:**
- API tests against the test database: save, read back, refuse, delete, rate limit, a stored retired part read back as its default.

**Manual:**
- Postman: save an Insignia, read `/api/me`, try an earned part not owned, delete.

## Out of scope

- Earning parts (AR-0388).

## Notes


