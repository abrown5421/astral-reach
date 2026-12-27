# AR-0035 — Profile and settings

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E03 Accounts and auth |
| Status | Done |
| Size | S |
| Depends on | [AR-0025](AR-0025-access-tokens.md), [AR-0034](AR-0034-name-filter.md) |
| Canon | [0052](../../lore/decisions/0052-authentication-and-accounts.md) (profile) |
| Branch | `feat-ar-0035-profile-and-settings` |
| PR | [#35](https://github.com/abrown5421/astral-reach/pull/35) |

## Context

A minimal profile: the display name others see, sign-in identities, settings, and the player's Commanders and galaxies.

## Requirements

1. `GET /api/me`: account ID, display name, email and whether it's verified, linked sign-in methods (types only), settings, and the list of Commanders with their galaxies.
2. `PATCH /api/me`: change the display name (checked by AR-0034; length limits as engine settings) and settings.
3. Settings are a Zod schema later epics extend (for example the Comms Setting in E25).
4. Changing the display name is rate limited.

## Acceptance criteria

- [x] Profile reads and updates work.
- [x] Blocked names are refused.
- [x] Settings validate.

## Test plan

**Automated:**
- API tests for each case.

**Manual:**
- Postman: read and update the profile.

## Out of scope

- The profile screen (E05).

## Notes

Other players see a Commander's name in each galaxy; whether the account display name is shown to others is decided by the views of later epics.
