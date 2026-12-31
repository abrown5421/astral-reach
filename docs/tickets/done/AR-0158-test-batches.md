# AR-0158 — Test batches

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E15 Mining, refining and materials |
| Status | Done |
| Size | M |
| Depends on | [AR-0157](AR-0157-refining-landscape.md), [AR-0146](AR-0146-nutrillium-stock-and-containment.md) |
| Canon | [0060](../../lore/decisions/0060-refining.md), [0067](../../lore/decisions/0067-hands-on-play.md) |
| Branch | `feat-ar-0158-test-batches` |
| PR | [#216](https://github.com/abrown5421/astral-reach/pull/216) |

## Context

Refining is experimentation: test batches return a spectrum readout that shapes the next try.

## Requirements

1. A test batch task (2–5 kg ore, 20–40 min) with chosen settings returns a **spectrum readout** (each behavior's share).
2. Department level sharpens the readout with hints; a Science "analyze" task narrows the search.
3. Incident odds at wild settings and on NT-9 runs, lowered by level (injuries or lost ore, never catastrophic).
4. Byproducts go to containment or are vented.
5. Numbers are provisional entries in the tuning module tagged **Q91** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Readouts match the landscape.
- [x] Hints improve with level.
- [x] Incidents stay non-catastrophic.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: `packages/sim/src/refining/` (`test-batch.ts`, `analyze.ts`, `refinery-view.ts`, `refinery-schema.ts`); state v31 `refinery`.

- **Ore by grade:** the hold keeps mined Nutrillium ore by grade (`nutrillium-ore-residual`, `-poor`, `-standard`, `-rich`, named e.g. "Standard Nutrillium Ore"), since grade sets how much ore a run needs (40c, R6). Mining loads the deposit's grade.
- **`test-batch`** (Mining and Refining; 0060 R4): settings, 2–5 kg of ore of a grade and a target behavior; 7.5 game days (about 30 real minutes) before department factors. The readout is the full NT-1 to NT-9 spectrum (share and kg) from the landscape. What comes out goes to the Nutrillium stock; unstable byproducts go to containment or are vented by the vent order (40d). The last 20 batches are kept for the board.
- **Hints** (R5), from the better of Mining and Refining's and Science's levels: level 2 says whether the target shows a trace (4% share or more), level 3 names the single step that would most raise it, level 4 says how many steps the nearest peak is. Level 1 gets the spectrum only.
- **Incidents** (40h, Q91): only when targeting NT-9 (5%) or an unstable behavior (8%), plus 4% for each setting at an edge, cut by 15% a level above 1, never above 25%. A flare loses the batch (the ore is spent) and one time in five hurts one crew member through the injury hook (E16); nothing else changes.
- **`analyze-results`** (Science; R5): after at least 3 test batches, takes about 40 real minutes and marks out a window on each setting holding the target's peak nearest the best batch so far: 5 steps wide at Science levels 1–2, 3 from level 3, placed by the task's seeded draw. It never gives a single point.
- **Refinery view part:** settings and steps, ore aboard by grade, recent batches newest first with their spectra. Nothing of the hidden landscape.

Walk (Postman, **Materials** folder, local API, `fresh-start`): granted 20 kg standard Nutrillium ore; the refinery showed three settings of 7 steps and no batches; Analyze Results was refused (needs 3 batches); a 4 kg batch at 4/4/4 left 16 kg; an hour later the board showed one batch with a full NT-1 to NT-9 spectrum summing to 1. The mining steps still pass.
