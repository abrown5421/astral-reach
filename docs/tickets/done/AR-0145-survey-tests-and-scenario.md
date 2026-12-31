# AR-0145 — Survey tests and scenario

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E13 Exploring and surveying |
| Status | Done |
| Size | M |
| Depends on | [AR-0132](AR-0132-knowledge-model.md), [AR-0133](AR-0133-system-sweep.md), [AR-0134](AR-0134-survey-levels.md), [AR-0135](AR-0135-estimates-and-capability.md), [AR-0136](AR-0136-survey-events.md), [AR-0137](AR-0137-artifact-framework.md), [AR-0138](AR-0138-scan-point-puzzle.md), [AR-0139](AR-0139-core-samples-and-payoff.md), [AR-0140](AR-0140-survey-charts-and-signature-profiles.md), [AR-0141](AR-0141-naming-bodies.md), [AR-0142](AR-0142-local-star-chart.md) |
| Canon | [0100](../../lore/decisions/0100-surveying-details.md), [0054](../../lore/decisions/0054-exploring-a-system.md), [0078](../../lore/decisions/0078-puzzle-layers.md), [0061](../../lore/decisions/0061-no-unwinnable-states.md), [CLAUDE.md](../../../CLAUDE.md) testing rules |
| Branch | `test-ar-0145-survey-tests-and-scenario` |
| PR | [#201](https://github.com/abrown5421/astral-reach/pull/201) |

## Context

Surveying is the first hands-on system; its determinism, privacy and solvability need tests.

## Requirements

1. Estimates and sweep results are identical for the same seed and inputs.
2. Views never contain unknown bodies or facts.
3. The puzzle can always locate each covered deposit's core within the minimum budget.
4. Charts merge correctly; profiles lower noise.
5. A `survey-ready` scenario: a vessel in its arrival system with an unswept system and a detailed survey ready to start.

## Acceptance criteria

- [x] All listed tests pass.
- [x] The scenario loads in the library check.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load `survey-ready` and walk the map.

## Out of scope

- Cross-system worst cases (E35).

## Notes

Seed regression: pin one sweep and one scan sequence's outputs.

Built with: Survey tests and the `survey-ready` scenario (`packages/sim/src/survey/survey.test.ts`, `scenarios/survey-ready.json`; 0100, 0054, 0078, 0061):

- **Seed regression:** one System Sweep and one scan sequence (four readings, a repeat included) with a detailed survey's estimates, pinned for the seed `survey-regression`.
- **Views at every level:** after a real sweep, every found body walked from level 0 to 3 shows exactly its level's facts (orbital, detailed, ground, the scan board from level 2); no unfound body appears by ID or designation; no hidden scan source appears; another Commander sees none of it.
- **Catch-up:** a sweep, an Orbital Scan and a Detailed Survey left for three weeks resolve the same as when advanced hour by hour (knowledge and changes equal), complete in end-time order, and leave nothing to resolve.
- **Solvable at the smallest budget:** on three galaxies, real Core Sample tasks on each covered vein's core, after one detailed survey only, strike every covered deposit with its exact amount, and a scan on each core still fits in the budget.
- Charts merging and profiles lowering noise were already covered (AR-0140, AR-0144); estimates and sweeps already had same-seed tests (AR-0133, AR-0135).
- **Fix found by the privacy test:** a sweep reveals every moon but finds small planets only by chance, so a moon could appear whose planet was unfound: the view carried the planet's ID and the System map had nothing to ring the moon around. A sweep that finds a moon now finds its planet too; "more may remain" counts what's still unfound.
- **`survey-ready` scenario:** one Commander two real hours in, in the arrival system BNP-0728, unswept (the star and six large planets); an Orbital Scan of BNP-0728 b has finished (with signs of the derelict), so a Detailed Survey is ready to start.
- Design call: finding a moon finds its planet (its orbit gives the planet away).

Walk (browser, headless Chrome against the local API and web dev server): loaded `survey-ready`: the System panel showed BNP-0728, "6 bodies known · 0 System Sweeps"; BNP-0728 b showed its orbital facts (rocky, 0.82 g, 824 K, thin nitrogen) and Start Detailed Survey. Started the Detailed Survey and a System Sweep, skipped 26 hours: 19 objects, including moon f-I with planet f (not an arrival planet: found with its moon); the scan board opened with 8 Scan Points. No console errors. Postman (Galaxy/Surveying, 27 requests) and `npm run e2e` passed.
