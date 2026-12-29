# AR-0080 — Generation solvability tests

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E07 Galaxy generation |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0079](done/AR-0079-generator-version-1.md) |
| Canon | [0061](../lore/decisions/0061-no-unwinnable-states.md), [0062](../lore/decisions/0062-no-win-audit-floors.md), [0094](../lore/decisions/0094-galaxy-shape-and-generation.md), [CLAUDE.md](../../CLAUDE.md) testing rules |
| Branch | `test-ar-0080-generation-solvability-tests` |
| PR | |

## Context

Solvability tests guard rule 11: generator invariants must hold for every seed, not just the fixtures.

## Requirements

1. Sweep many seeds (a fast set in every CI run, a large set in a nightly-style manual target) and check: every arrival system's guarantees (AR-0077); residual Nutrillium ore in every system sampled, enough for the worst-case jump; 25 starting regions with minimum spacing; Station count and distance from starts; a derelict in every arrival system.
2. Report the failing seed and invariant clearly so it can be reproduced.
3. Add the failing seeds of any bug as permanent cases.

## Acceptance criteria

- [ ] All invariants hold for the CI seed set.
- [ ] The large sweep runs on demand and reports results.
- [ ] Failures name the seed and invariant.

## Test plan

**Automated:**
- The sweep tests themselves.

**Manual:**
- Run the large sweep locally once and record its result in the PR.

## Out of scope

- Scenario-based worst cases (E35).

## Notes

Keep the CI set fast; the large sweep is for generator changes.
