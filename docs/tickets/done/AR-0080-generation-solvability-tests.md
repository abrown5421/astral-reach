# AR-0080 — Generation solvability tests

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E07 Galaxy generation |
| Status | Done |
| Size | M |
| Depends on | [AR-0079](AR-0079-generator-version-1.md) |
| Canon | [0061](../../lore/decisions/0061-no-unwinnable-states.md), [0062](../../lore/decisions/0062-no-win-audit-floors.md), [0094](../../lore/decisions/0094-galaxy-shape-and-generation.md), [CLAUDE.md](../../../CLAUDE.md) testing rules |
| Branch | `test-ar-0080-generation-solvability-tests` |
| PR | [#118](https://github.com/abrown5421/astral-reach/pull/118) |

## Context

Solvability tests guard rule 11: generator invariants must hold for every seed, not just the fixtures.

## Requirements

1. Sweep many seeds (a fast set in every CI run, a large set in a nightly-style manual target) and check: every arrival system's guarantees (AR-0077); residual Nutrillium ore in every system sampled, enough for the worst-case jump; 25 starting regions with minimum spacing; Station count and distance from starts; a derelict in every arrival system.
2. Report the failing seed and invariant clearly so it can be reproduced.
3. Add the failing seeds of any bug as permanent cases.

## Acceptance criteria

- [x] All invariants hold for the CI seed set.
- [x] The large sweep runs on demand and reports results.
- [x] Failures name the seed and invariant.

## Test plan

**Automated:**
- The sweep tests themselves.

**Manual:**
- Run the large sweep locally once and record its result in the PR.

## Out of scope

- Scenario-based worst cases (E35).

## Notes

Keep the CI set fast; the large sweep is for generator changes.

Built with: `space/solvability.ts` adds `galaxyProblems(generator, seedText, sampleSystems?)`, which checks every generation invariant from requirement 1: 25 starting regions at least `startMinSpacing` apart; in each arrival system the stage-one guarantees (`arrivalProblems`), the deposit floors (`arrivalShortfalls`) and a derelict; 7–12 Stations clear of every start; and at least 180 kg of residual Nutrillium ore (`WORST_CASE_JUMP_ORE`) in sampled systems. Each problem names the seed and the invariant (`formatProblem`), and a generation error comes back as a problem rather than a throw. CI runs `SOLVABILITY_SEEDS` plus `PERMANENT_CASES`. The large sweep is `npm run sweep:galaxies -- [galaxies] [sampled systems]`, the `sim:sweep` target (`tools/sweep-galaxies.mjs`, defaults 200 and 200).

The first run found a bug: in seed `solvable-2`, region 21's Nutrillium ore topped up to 1,500 kg but summed a few units in the last place under the floor. `arrivalShortfalls` now tolerates 1e-6 kg. Generation is unchanged, so the v1 fixture still holds. `solvable-2` is the first permanent case.
