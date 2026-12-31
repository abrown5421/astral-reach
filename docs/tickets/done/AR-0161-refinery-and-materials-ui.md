# AR-0161 — Refinery and materials UI

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E15 Mining, refining and materials |
| Status | Done |
| Size | L |
| Depends on | [AR-0155](AR-0155-extraction.md), [AR-0158](AR-0158-test-batches.md), [AR-0159](AR-0159-processes-and-production.md), [AR-0160](AR-0160-recipes-and-fabrication.md), [AR-0056](AR-0056-hud-frame.md) |
| Canon | [0060](../../lore/decisions/0060-refining.md), [0038](../../lore/decisions/0038-resources-and-materials.md) |
| Branch | `feat-ar-0161-refinery-and-materials-ui` |
| PR | [#220](https://github.com/abrown5421/astral-reach/pull/220) |

## Context

Players need a refinery board and an inventory.

## Requirements

1. Refinery board: three setting dials, test batch history with spectrum charts, hints, save as Process.
2. Production and fabrication queues.
3. Inventory and cargo screen by category; mining actions from the body panel.
4. Glossary terms exactly; accessibility baseline ([0092](../../lore/decisions/0092-web-client-conventions.md)).

## Acceptance criteria

- [x] All refining actions work from the board.
- [x] Inventory matches the sim.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `refinery-lab`, run test batches, save a Process, produce NT-9.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: `apps/web/src/refinery/`, plus panel registration and the body panel.

- **Refinery panel** (0060): three setting dials (Temperature, Field Strength, Gravity Gradient), ore amount and grade, and the behavior looked for. The test-batch history comes newest first, with a spectrum chart (an SVG with a text equivalent and the top three behaviors in words), hints and a "Save as … Process" button. Analyze results sends Science. Production covers the Processes table (A.R.I. Standard Protocols and saved ones), a run form with a standing order, the refinery queue and the latest readouts in plain words.
- **Cargo panel** (0038): the hold by material category, with a meter and "X kg of Y kg in use, Z kg free". The fabrication board lists the recipes the vessel can run, how many batches the hold covers and a start button for each. The fabrication queue is shown too.
- **Mining from the body panel:** while the vessel orbits a body, a Mining table lists each known deposit, its face left and a batch under each policy, with the kg and the recovery time, or the reason it can't run.
- **Sim:** the refinery view's test entries carry the hints for the Commander's current readout level.
- Refinery and Cargo are vessel-stage panels (hotkeys 7 and 8).
- A slow guarantee test got a 30-second timeout (it timed out under load in `nx affected`).

Walk (browser, local API, `refinery-lab`): the Refinery listed the scenario's test batch (NT-8 39%, NT-7 22%, NT-9 15%). Saving it made "Rough NT-9 (Fold) Process". A second test batch at Temperature 6 joined the history. A Standard NT-9 run on 40 kg made 0.33 kg of NT-9, and standard ore went from 396 to 353 kg. In Cargo, starting "Melt and filter Water Ice" put it in the fabrication queue. Flying to a planet, then an Orbital Scan and a Detailed Survey, showed the Mining table. A sustainable Iron Ore batch brought in 79.8 kg: the hold went from 992 to 1,072 kg and the face to 99%. No console errors.
