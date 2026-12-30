# AR-0100 — Lifecycle tests

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E09 Galaxy lifecycle |
| Status | Done |
| Size | M |
| Depends on | [AR-0094](AR-0094-closing-enrollment.md), [AR-0097](AR-0097-neglect-decay-engine.md) |
| Canon | [0007](../../lore/decisions/0007-galaxy-capacity.md), [0010](../../lore/decisions/0010-permanent-galaxies-neglect-decay.md), [0096](../../lore/decisions/0096-lifecycle-details.md), [CLAUDE.md](../../../CLAUDE.md) testing rules |
| Branch | `test-ar-0100-lifecycle-tests` |
| PR | [#154](https://github.com/abrown5421/astral-reach/pull/154) |

## Context

Lifecycle rules involve races and long gaps; they need focused tests.

## Requirements

1. Races: many simultaneous joins never exceed 25; simultaneous galaxy creation yields one galaxy.
2. Enrollment closing over time with the test clock.
3. Decay pace across absences of 1 day, 1 week and 4 weeks, with a stand-in holdings hook, matching the tuned targets.
4. Ownerless Commanders decay; returning players stop decay.
5. Add a scenario: a galaxy with two Commanders, one absent for a week.

## Acceptance criteria

- [x] All listed tests pass.
- [x] The scenario loads in the scenario library check.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load the scenario and read the absent Commander's report.

## Out of scope

- Holding loss details (E21).

## Notes

These tests protect rules that are hard to see in play; keep them fast.

Built with: Built with: much of the list already had tests from AR-0091–AR-0097 (the 30-way Begin Expedition race, simultaneous galaxy creation, ownerless decay, activity cancelling decay, big-versus-sliced catch-up), so this adds what was missing. Sim `neglect/pace.test.ts`: a stand-in hook with 30 holdings plus the home world; one advance across absences of 1 day, 1 week and 4 weeks takes 0, 3 and 13 holdings (weakest first, at grace + n × pace), the same for an ownerless Commander, and checks the tuned grace (3 days) and pace (2 days). A player who returns at day 10 and visits daily loses nothing more through day 28; leaving again waits out a fresh grace period. API `game/lifecycle.db.test.ts`: a galaxy filled to 20 Commanders takes the last 5 places from 10 racers, 5 by Begin Expedition and 5 by invite code, never passing 25 (leftover beginners open one next galaxy; leftover friends get `GALAXY_CLOSED`). Enrollment on the test clock: enrolling at day 1, week 1, week 2 and a minute before the window ends (My galaxies and the requirements agree), closed at the window's end as soon as anyone looks, stored closed by the next Begin Expedition, which opens the next galaxy that the first player may then join. New scenario `absent-commander`: b sets a dev timer and stays away a week while a leaves a dev note each day; b's report lists the timer, a's is empty. Also fixed: the AR-0099 screens test used the game-time window as real milliseconds (it passed by overshooting), and the Postman README's formatting. Walk: loaded `absent-commander` into the local API and read the reports as each Commander: b's lists "Deep-space watch" firing, a's is empty, and b's next visit starts afresh.
