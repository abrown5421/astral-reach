# AR-0140 — Survey Charts and Signature Profiles

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Done |
| Size | M |
| Depends on | [AR-0137](AR-0137-artifact-framework.md), [AR-0139](AR-0139-core-samples-and-payoff.md) |
| Canon | [0078](../../lore/decisions/0078-puzzle-layers.md) (98a), [0100](../../lore/decisions/0100-surveying-details.md) (S5, S6), [0054](../../lore/decisions/0054-exploring-a-system.md) (8e) |
| Branch | `feat-ar-0140-survey-charts-and-signature-profiles` |
| PR | [#196](https://github.com/abrown5421/astral-reach/pull/196) |

## Context

Survey work turns into two artifacts: a chart of a body and a profile of how a material reads on a world type.

## Requirements

1. A **Survey Chart** artifact for a body: the owner's survey level, capability and puzzle results (exact amounts, best plots). Applying a received chart merges it into knowledge (AR-0132).
2. Charts update when the owner surveys again (a new version; older copies stay as they were).
3. A **Signature Profile** for (material, world type), earned on the first Core Sample hit for that pair; it lowers scan noise for that pair, improving with later hits up to a cap.
4. Numbers are provisional entries in the tuning module tagged **Q105** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Applying a chart gives the better knowledge.
- [x] Profiles are earned on first hits and lower noise.
- [x] Profiles cap.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Trading charts and profiles (E28).

## Notes

Signatures are seeded per galaxy, so profiles only help in their own galaxy (98e).

Built with: Survey Charts and Signature Profiles (`packages/sim/src/survey/charts.ts`), the first artifact kinds:

- **Survey Chart** payload: version, system, body, designation, level, capability, and the deposits struck on their cores (exact amount, region, best plot). Made after the Commander's first survey of a body and revised in place (version + 1) after every survey or core hit that adds something; copies others hold are separate artifacts and stay as they were.
- **Receiving a chart** (`copyArtifact`): the better of the receiver's knowledge and the chart's for the body, and its system marked charted; its struck deposits read as exact in the receiver's view (`knownStruck`, `knownBestPlot` for E15).
- **Signature Profile** payload: material, world type (the body type), hits. The first Core Sample hit on (material, world type) earns one; later hits add to it up to 5. Noise in that material's band on that world type is ×0.8 after the first hit, ×0.9 per later hit (Q105); the best profile held (own or a copy) counts.
- **Wiring through hooks** (no import cycles): `SurveyHooks.surveyed` charts after each survey; `coreSampleKind(location, {struck})` earns profiles and revises the chart; `placeScanKind(location, signatureNoiseFactor)` reads profiles.
- Payload schemas live in `artifacts/payloads.ts`; the game's registry moved to `artifacts/game.ts`.
- Design calls: charts are automatic (one per surveyed body, always current); receiving a chart marks its system charted; a band-level profile effect (a reading mixes the band's materials); the profile numbers.

Walk (local API, `fresh-start`): after a detailed survey, five scans and three Core Samples on PMG-5228 k (the third struck a water-ice vein's core), the view's artifacts listed "Survey Chart: PMG-5228 k (level 2)" at version 2 with one struck deposit, and "Signature Profile: water-ice on ice worlds (1 hit)". Copying is covered by sim tests (trade is E28). The Postman folder Galaxy / Surveying passed. Found while testing: the API rate-limit test "counts concurrent requests exactly" failed once locally and passed on rerun (flaky).
