# AR-0095 — Invite codes

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E09 Galaxy lifecycle |
| Status | Done |
| Size | M |
| Depends on | [AR-0093](AR-0093-begin-expedition.md) |
| Canon | [0009](../../lore/decisions/0009-galaxy-lifecycle-and-encounters.md), [0096](../../lore/decisions/0096-lifecycle-details.md) (Y6), [glossary: Invite Code](../../lore/glossary.md) |
| Branch | `feat-ar-0095-invite-codes` |
| PR | [#149](https://github.com/abrown5421/astral-reach/pull/149) |

## Context

Friends join each other through invite codes while a galaxy is enrolling.

## Requirements

1. `POST /api/galaxies/:id/invites`: a Commander in an enrolling galaxy creates a code (short, readable, hard to guess, from the secure random source), up to a cap per Commander (Q117).
2. List and revoke your codes.
3. `POST /api/expeditions/join`: join by code; checks the galaxy is enrolling and has room, and applies the same requirements and limits as Begin Expedition.
4. Codes stop working when the galaxy closes or they're revoked.
5. Rate limit code attempts to stop guessing.
6. Numbers are provisional entries in the tuning module tagged **Q117** (AR-0004).

## Acceptance criteria

- [x] Creating, listing, revoking and joining work.
- [x] Codes fail after closing or revoking.
- [x] Guessing is rate limited.

## Test plan

**Automated:**
- API tests for each case.

**Manual:**
- Postman: create a code with one account and join with another.

## Out of scope

- The screen (AR-0099).

## Notes

Codes reveal the galaxy only to the person who uses them; seeds stay hidden.

Built with: Built with: codes live in a new `invites` collection (`stores/invites.ts`), not in galaxy state, since they change nothing in the galaxy. A code is 10 characters from a 30-letter alphabet without look-alikes, drawn with Node's `randomInt`, shown `XXXXX-XXXXX`; case, spaces and hyphens don't matter when typed. `POST/GET/DELETE /api/galaxies/:galaxyId/invites[/:code]` create (409 `GALAXY_CLOSED` once the galaxy no longer has room, 409 `INVITE_CAP` at 3 held), list (the caller's own only) and revoke. `POST /api/expeditions/join` looks the code up (404 `INVITE_INVALID` for unknown, revoked or malformed alike) and places the Commander through the same placer as Begin Expedition, refactored into `createPlacer` with a new `joinGalaxy` (409 `GALAXY_CLOSED`, `ALREADY_IN_GALAXY`, the same requirements). Guessing: 10 attempts an hour per IP (`INVITE_ATTEMPT_LIMIT`) on top of the 5-an-hour per-account join limit. Concurrent creates that go over the cap take their own code back, so the cap always holds. New Q117 tuning entries: `inviteCodeCap` 3, `inviteAttemptMax` 10. 13 API tests against a real database; a mutation check (dropping the IP limit) fails the guessing test. Walk: the new Postman folder Galaxy → Invite codes and Galaxy → Expeditions passed against the local API.
