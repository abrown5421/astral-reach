# AR-0162 — Materials tests and scenario

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E15 Mining, refining and materials |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0155](done/AR-0155-extraction.md), [AR-0156](done/AR-0156-regrowth.md), [AR-0157](done/AR-0157-refining-landscape.md), [AR-0158](done/AR-0158-test-batches.md), [AR-0159](done/AR-0159-processes-and-production.md), [AR-0160](done/AR-0160-recipes-and-fabrication.md) |
| Canon | [0060](../lore/decisions/0060-refining.md), [0073](../lore/decisions/0073-regrowth.md), [0061](../lore/decisions/0061-no-unwinnable-states.md) |
| Branch | `test-ar-0162-materials-tests-and-scenario` |
| PR | |

## Context

Refining and regrowth need determinism and solvability tests.

## Requirements

1. Landscape seed regression.
2. The Standard Protocol always yields NT-9 from any ore.
3. Regrowth floors and catch-up.
4. A `refinery-lab` scenario: ore in stock and a refinery ready.

## Acceptance criteria

- [ ] All listed tests pass.
- [ ] The scenario loads in the library check.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load `refinery-lab`.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
