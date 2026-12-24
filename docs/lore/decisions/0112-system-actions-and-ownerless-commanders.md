# 0112 — System actions mark Commanders ownerless

Status: Accepted
Date: 2026-12-23
Area: Technical
Builds on: [0052](0052-authentication-and-accounts.md) (85h, deleting an account), [0096](0096-lifecycle-details.md) (Y5, ownerless Commanders decay), [0051](0051-dev-workflow-and-testing.md)

## Context
When a player deletes their account, or an admin closes one (AR-0037), each of its Commanders must be marked **ownerless** in its galaxy, so E09 can make them dormant and subject to neglect decay. Galaxy state changes only through commands (architecture rule 2), but this change comes from the account's lifecycle, not from a player playing.

## Decision
- **Actions, in channels.** The sim has an action framework next to player commands (AR-0041): each channel has its own registry, the same handler shape, and the same runner (its own random stream, frozen input, checked state and events). `dev` is for debug actions in local and test builds. **`system`** is for account lifecycle changes that the API applies itself. System actions are never accepted over HTTP, and commands, dev actions and system actions can't be sent through each other's paths.
- **`mark-commander-ownerless`** sets `ownerlessSince` (the real time) on the Commander. The Commander stays in the galaxy with everything it changed. Marking one that's already ownerless changes nothing, so a retried deletion is safe. Each applied action reports a `system` event.
- **Galaxy document version 2.** Commanders gain the optional `ownerlessSince`, and a migration lifts version 1 documents, in which every Commander is owned. The version is bumped because the Commander schema strips unknown fields: older code would otherwise drop the mark without noticing.
- **The account keeps only its ID record.** Display name, email, identities, settings and extra roles go, and the status becomes `deleted` (by the player) or `closed` (by an admin). An optional `closure` records the reason, the time and the admin. The account schema is strict, so the added optional field needs no migration: every stored account stays valid, and older code would refuse a closed account rather than misread it.
- **Order:** Commanders first, then the account, then sessions and email links. A request that fails halfway can run again.

## Alternatives considered
- **Account side only:** keep galaxy state as it is and have the API tell the sim which Commanders are ownerless when it advances (E09). Less work now, but the sim couldn't see ownership in its own state, and every read would need the account store.

## Consequences
- E09 reads `ownerlessSince` to start dormancy and decay.
- Deleting an account needs the password again. Accounts without one (Google or Discord only) get re-authentication with those sign-in tickets (AR-0031, AR-0032).
