# AR-0010 — Timer engine

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E01 Sim foundations |
| Status | Done |
| Size | L |
| Depends on | [AR-0003](AR-0003-game-time.md), [AR-0007](AR-0007-galaxy-state-model.md), [AR-0009](AR-0009-command-framework.md) |
| Canon | [0002](../../lore/decisions/0002-time-model.md), [0013](../../lore/decisions/0013-time-scale.md), [CLAUDE.md](../../../CLAUDE.md) architecture rule 7 |
| Branch | `feat-ar-0010-timer-engine` |
| PR | [#12](https://github.com/abrown5421/astral-reach/pull/12) |

## Context

Long actions are real-time timers that finish whether or not the player is online. They resolve lazily, in order of end time, when the galaxy is next loaded.

## Requirements

1. Define a `Timer` schema: ID, kind, `startedAt` and `duration` in **real milliseconds** (converted once from game time when scheduled), payload, owner and the sequence number at creation.
2. Provide `scheduleTimer(state, timer)` for handlers to start timers.
3. Implement `advanceTo(state, now)`: repeatedly takes the earliest timer whose end time ≤ `now`, resolves it as if at its end time (the context's `now` is the end time), and applies its effects and events. Ties are broken by creation sequence.
4. Timers resolved during `advanceTo` may schedule new timers; those that end before `now` are resolved in the same call, in the correct order.
5. Each timer kind has a registered resolver with the same purity rules as command handlers; outcomes depend only on inputs, seed and end time (0002).
6. Calling `advanceTo` twice with the same `now` changes nothing the second time; calling it with an earlier `now` than already reached is a no-op.
7. Cancelling a timer is supported through a helper for handlers.
8. A safety limit on resolutions per call returns a typed error instead of looping forever.
9. `packages/sim` stays pure: Zod and its own code only, no clock reads ([CLAUDE.md](../../../CLAUDE.md) architecture rule 1).

## Acceptance criteria

- [x] Timers resolve in end-time order, with ties in creation order.
- [x] A chain of timers spawning timers resolves fully within one call when all end before `now`.
- [x] Idempotent and monotonic as described.
- [x] Resolution results don't depend on when `advanceTo` is called, only on the timers and `now`.
- [x] The safety limit triggers on a runaway chain in tests.

## Test plan

**Automated:**
- Ordering, chaining, cancelling, idempotence and safety-limit tests with stand-in timer kinds.
- Large-gap tests come in AR-0011.

**Manual:**
- None beyond reviewing the code and running the tests; there is no API or UI yet.

## Out of scope

- Real timer kinds (later epics).
- Offline safeguards (E12, E16), which are rules inside resolvers.

## Notes

The safety limit's size goes in the tuning module (AR-0004), tagged as an engine setting rather than a numbers question.
