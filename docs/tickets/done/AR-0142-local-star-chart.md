# AR-0142 — Local star chart

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Done |
| Size | S |
| Depends on | [AR-0132](AR-0132-knowledge-model.md), [AR-0113](AR-0113-unlock-registry.md) |
| Canon | [0100](../../lore/decisions/0100-surveying-details.md) (S8), [0066](../../lore/decisions/0066-milestones.md), [0045](../../lore/decisions/0045-ship-to-civilization.md) |
| Branch | `feat-ar-0142-local-star-chart` |
| PR | [#198](https://github.com/abrown5421/astral-reach/pull/198) |

## Context

From milestone 2 the Vessel stage has a local star chart, so the jump stages have a map.

## Requirements

1. From milestone 2 (unlock registry), list stars within the current jump range with type and distance.
2. Large planets of a system become known on arrival or from a traded chart.
3. A view part for the chart.
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] The chart appears at milestone 2.
- [x] It lists only stars in range.
- [x] No planets appear for unvisited, uncharted systems.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Jump range (E14).

## Notes

Jump range reads from a provider until E14.

Built with: The local star chart (`packages/sim/src/survey/star-chart.ts`; 0100 S8, 0066):

- **`starChart` view part:** null before the `local-star-chart` unlock (milestone 2, Survey); from then, the stars within jump range of the vessel's system, nearest first. Each star: system ID, star code, primary star class and color, companion count, distance (ly, one decimal), and whether the Commander has visited or charted it. No planets: a system's large planets become known on arrival or from a traded Survey Chart, which the knowledge model (AR-0132, AR-0140) already does.
- **Jump range** reads from a `JumpRangeProvider`; until E14 the stand-in is the stage-one range (15 ly, `tuning.generation.stageOneRange`).
- **Stand-in arrival for placed Commanders** (dev tools, scenarios) now also needs another star within the stage-one range, as a real arrival has (0056 38i). Without it, fresh-start's chart was empty. Placed Commanders now arrive in PMG-3906's neighbor (`s-9-4:19-6:0`) instead of PMG-5228 (`:3`); every sim, API, e2e test and the Postman folder still pass.
- Design calls: the chart lists every star in range (not only known ones), with visited and charted flags; star type is the primary's class and color, plus a companion count.

Walk (local API, `fresh-start`): before milestone 2 `starChart` was null; after the `grant-dev-milestone` dev action (2), it listed PMG-3906 (red dwarf, 13 ly) from the arrival system at range 15, and the knowledge part still held only the arrival system. The Postman folder Galaxy / Surveying passed (27 requests, three new). `npm run e2e` passed.
