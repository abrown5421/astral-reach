# AR-0093 — Begin Expedition

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E09 Galaxy lifecycle |
| Status | Done |
| Size | L |
| Depends on | [AR-0091](AR-0091-creating-galaxies.md), [AR-0092](AR-0092-commander-and-starting-state.md), [AR-0022](AR-0022-rate-limiting.md), [AR-0024](AR-0024-player-accounts.md) |
| Canon | [0009](../../lore/decisions/0009-galaxy-lifecycle-and-encounters.md), [0052](../../lore/decisions/0052-authentication-and-accounts.md) (85c–85e), [0053](../../lore/decisions/0053-in-house-auth-and-age-limit.md), [0096](../../lore/decisions/0096-lifecycle-details.md) (Y2, Y4), [galaxy lifecycle](../../lore/world/galaxy-lifecycle.md) |
| Branch | `feat-ar-0093-begin-expedition` |
| PR | [#147](https://github.com/abrown5421/astral-reach/pull/147) |

## Context

"Begin Expedition" puts the player into a galaxy chosen by the server: the oldest enrolling galaxy with room, or a new one.

## Requirements

1. `POST /api/expeditions`: requires a signed-in account that passed the age gate, accepted the current Terms, and has a verified email or a social sign-in (0052 85d).
2. One Commander per galaxy per account: skip galaxies the account is already in.
3. Pick the **oldest enrolling galaxy with room**; if none, create one (AR-0091).
4. Pick a **random unused starting region** (from the API's secure random source) and call `addCommander`; save with optimistic concurrency; on conflict, retry from loading.
5. **The 25 cap holds under races:** a join that would exceed 25 fails its save and retries into another galaxy.
6. Link the Commander to the account (AR-0024).
7. Rate limit joins per account (AR-0022, Q117).
8. Respond with the galaxy ID and the Commander's first view.
9. Numbers are provisional entries in the tuning module tagged **Q117** (AR-0004).

## Acceptance criteria

- [x] A new player joins the oldest enrolling galaxy with room.
- [x] A galaxy never exceeds 25 Commanders under a race of 30 simultaneous joins.
- [x] Unverified accounts are refused.
- [x] An account can't get two Commanders in one galaxy.

## Test plan

**Automated:**
- API tests including a 30-way race.

**Manual:**
- Postman: begin an expedition twice with two accounts and see them land in the same galaxy.

## Out of scope

- The screens (AR-0099).
- Invite codes (AR-0095).

## Notes

Restarting after a collapse or retirement uses this same flow into a newly enrolling galaxy (0082).

Built with: Built with: `POST /api/expeditions` (`game/expeditions.ts`, `routes/expeditions.ts`). Requirements: the age gate is passed at account creation (`ageCheck` is always adult); current Terms (409 `TERMS_OUTDATED`); a verified email, Google or Discord (403 `EMAIL_NOT_VERIFIED`). The flow picks the oldest enrolling galaxy with room that the account isn't in, or creates one (AR-0091). Enrolling galaxies found full or past their window are closed on the way (`closeEnrollmentIfDue`, `hasRoom` in the sim; AR-0094 makes every save close them). It picks a random unused region with `crypto.randomInt` and stores the arrival system generated for that region (tests use a stand-in; one test uses the real generation). `addCommander` runs through `writeGalaxy` (new `attempts` option) and closes the galaxy in the same save when it reaches 25. Begin Expedition re-chooses up to `lifecycle.joinAttempts` (40) times, so all 30 racers land: 25 in one galaxy, 5 in the next. The account link (`accounts.addCommander`) comes after the galaxy save; if it fails, the Commander's recorded `accountId` lets the next request find and link it (200) instead of adding a second. Join limit: `lifecycle.joinRateLimitMax`/`Window` (5 an hour per account, Q117); `lifecycle.galaxyCapacity` (25, settled 0007). Provisional design call where canon is silent: an account already in the only enrolling galaxy gets 409 `ALREADY_IN_ENROLLING_GALAXY` (one enrolling galaxy at a time). Mutation checks: not closing at 25 fails the same-save test; also dropping the room check lets the race overfill. Walk: the new Postman folder Galaxy → Expeditions passed against the local API; two new verified accounts landed in the same galaxy (regions 9 and 14, generated arrival systems).
