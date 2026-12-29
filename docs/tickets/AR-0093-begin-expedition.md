# AR-0093 — Begin Expedition

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E09 Galaxy lifecycle |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0091](done/AR-0091-creating-galaxies.md), [AR-0092](done/AR-0092-commander-and-starting-state.md), [AR-0022](done/AR-0022-rate-limiting.md), [AR-0024](done/AR-0024-player-accounts.md) |
| Canon | [0009](../lore/decisions/0009-galaxy-lifecycle-and-encounters.md), [0052](../lore/decisions/0052-authentication-and-accounts.md) (85c–85e), [0053](../lore/decisions/0053-in-house-auth-and-age-limit.md), [0096](../lore/decisions/0096-lifecycle-details.md) (Y2, Y4), [galaxy lifecycle](../lore/world/galaxy-lifecycle.md) |
| Branch | `feat-ar-0093-begin-expedition` |
| PR | |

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

- [ ] A new player joins the oldest enrolling galaxy with room.
- [ ] A galaxy never exceeds 25 Commanders under a race of 30 simultaneous joins.
- [ ] Unverified accounts are refused.
- [ ] An account can't get two Commanders in one galaxy.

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
