# AR-0145 — Survey tests and scenario

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E13 Exploring and surveying |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0132](done/AR-0132-knowledge-model.md), [AR-0133](done/AR-0133-system-sweep.md), [AR-0134](done/AR-0134-survey-levels.md), [AR-0135](done/AR-0135-estimates-and-capability.md), [AR-0136](done/AR-0136-survey-events.md), [AR-0137](done/AR-0137-artifact-framework.md), [AR-0138](done/AR-0138-scan-point-puzzle.md), [AR-0139](done/AR-0139-core-samples-and-payoff.md), [AR-0140](done/AR-0140-survey-charts-and-signature-profiles.md), [AR-0141](done/AR-0141-naming-bodies.md), [AR-0142](done/AR-0142-local-star-chart.md) |
| Canon | [0100](../lore/decisions/0100-surveying-details.md), [0054](../lore/decisions/0054-exploring-a-system.md), [0078](../lore/decisions/0078-puzzle-layers.md), [0061](../lore/decisions/0061-no-unwinnable-states.md), [CLAUDE.md](../../CLAUDE.md) testing rules |
| Branch | `test-ar-0145-survey-tests-and-scenario` |
| PR | |

## Context

Surveying is the first hands-on system; its determinism, privacy and solvability need tests.

## Requirements

1. Estimates and sweep results are identical for the same seed and inputs.
2. Views never contain unknown bodies or facts.
3. The puzzle can always locate each covered deposit's core within the minimum budget.
4. Charts merge correctly; profiles lower noise.
5. A `survey-ready` scenario: a vessel in its arrival system with an unswept system and a detailed survey ready to start.

## Acceptance criteria

- [ ] All listed tests pass.
- [ ] The scenario loads in the library check.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load `survey-ready` and walk the map.

## Out of scope

- Cross-system worst cases (E35).

## Notes

Seed regression: pin one sweep and one scan sequence's outputs.
