# AR-0095 — Invite codes

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E09 Galaxy lifecycle |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0093](done/AR-0093-begin-expedition.md) |
| Canon | [0009](../lore/decisions/0009-galaxy-lifecycle-and-encounters.md), [0096](../lore/decisions/0096-lifecycle-details.md) (Y6), [glossary: Invite Code](../lore/glossary.md) |
| Branch | `feat-ar-0095-invite-codes` |
| PR | |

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

- [ ] Creating, listing, revoking and joining work.
- [ ] Codes fail after closing or revoking.
- [ ] Guessing is rate limited.

## Test plan

**Automated:**
- API tests for each case.

**Manual:**
- Postman: create a code with one account and join with another.

## Out of scope

- The screen (AR-0099).

## Notes

Codes reveal the galaxy only to the person who uses them; seeds stay hidden.
