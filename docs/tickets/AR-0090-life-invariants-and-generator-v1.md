# AR-0090 — Life invariants and generator v1

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E08 Life and civilization generation |
| Status | In progress |
| Size | M |
| Depends on | [AR-0084](done/AR-0084-populations.md), [AR-0087](done/AR-0087-seeded-history.md), [AR-0088](done/AR-0088-nutrillium-bonded-species.md), [AR-0079](done/AR-0079-generator-version-1.md) |
| Canon | [0032](../lore/decisions/0032-life-layers-and-enclaves.md) (never generate), [0095](../lore/decisions/0095-life-generation.md) (L6), [0061](../lore/decisions/0061-no-unwinnable-states.md), [0051](../lore/decisions/0051-dev-workflow-and-testing.md) |
| Branch | `test-ar-0090-life-invariants-and-generator-v1` |
| PR | |

## Context

Generation must never produce a galaxy with no Enclaves, all-hostile or all-friendly life, or all-neutral UL; and the starting-region limits must always hold.

## Requirements

1. Galaxy-level invariant checks: at least one Enclave; life is neither all hostile nor all friendly; UL is not all neutral; L6 limits; the arrival hostile-UL cap.
2. If a seed would break an invariant, adjust deterministically (for example re-roll a disposition with a fixed fallback stream) so every seed passes.
3. Add life generation to generator version 1 (AR-0079) with fixtures, before any real galaxy exists.
4. Add these checks to the solvability sweep (AR-0080).

## Acceptance criteria

- [ ] Every seed in the CI set passes every invariant.
- [ ] Generator v1 fixtures include life.
- [ ] The large sweep passes on demand.

## Test plan

**Automated:**
- Invariant and fixture tests.

**Manual:**
- Run the large sweep once and record the result in the PR.

## Out of scope

- Scenario worst cases (E35).

## Notes

Galaxy-level checks need the whole galaxy's Enclave list, which is cheap; species-level checks sample bodies.
