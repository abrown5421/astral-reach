# AR-0156 — Regrowth

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E15 Mining, refining and materials |
| Status | Done |
| Size | M |
| Depends on | [AR-0155](AR-0155-extraction.md) |
| Canon | [0073](../../lore/decisions/0073-regrowth.md), [0062](../../lore/decisions/0062-no-win-audit-floors.md) |
| Branch | `feat-ar-0156-regrowth` |
| PR | [#214](https://github.com/abrown5421/astral-reach/pull/214) |

## Context

Deposits regrow over time; rarer materials regrow more slowly; nothing regrows below its floor.

## Requirements

1. Closed-form regrowth per deposit by category and rarity (minerals expose new face, volatiles replenish, biological grows slower when depleted, invented materials follow their own physics, Nutrillium ore regrows unexplained).
2. Stripping speeds extraction but slows regrowth; regrowth floors always hold (rule 11).
3. Stored state is only the last extraction and its time.
4. Numbers are provisional entries in the tuning module tagged **Q103** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Regrowth is exact across catch-up.
- [x] Floors hold.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: `packages/sim/src/materials/regrowth.ts`; faces read through it.

- **The curve** (0073 75c): a face recovers along a logistic curve from the last extraction, the only stored state: fastest part full, slowest bare. A bare face regrows from a small seed share (2%; living things 0.5%, so they take longest to come back). Closed-form, so it's the same however time is advanced.
- **Rates** (75d, Q103): bare to full in about 1.5, 4, 10.5 and 31.5 real days by rarity. Volatiles ×0.6, minerals ×1.25 (hydrocarbons and regolith count as minerals), living things and Nutrillium ore ×1. Zephyrium ×0.4, Hadalite and Nullstone ×1.5. Relic Alloy never returns.
- **Strip costs later:** sustainable leaves half the face, which recovers in about half the time a stripped one takes.
- **Regrowth floors** (75h): in an arrival system, every deposit of a guaranteed material (Water Ice, Bauxite, Copper Ore, Iron Ore, Silica Sand, Regolith, Nutrillium ore) regrows to at least its floor within a real day, however hard anyone strips it. The floor is the material's arrival guarantee, or the whole face if smaller. Other deposits have none.
- A face back to full drops its stored entry.
- **Mining readout:** each policy shows how long the face would take to recover after its next batch (75c's projection).

Walk (Postman, **Materials** folder, local API, `survey-ready`): after the batch the face was below full; a day later it had regrown, and each policy showed a recovery time, strip's the longer.
