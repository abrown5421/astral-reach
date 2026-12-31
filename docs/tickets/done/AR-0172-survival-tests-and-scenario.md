# AR-0172 — Survival tests and scenario

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E16 Crew survival |
| Status | Done |
| Size | M |
| Depends on | [AR-0163](AR-0163-starting-manifest.md), [AR-0164](AR-0164-food.md), [AR-0165](AR-0165-cryo-and-waking.md), [AR-0166](AR-0166-hunting.md), [AR-0167](AR-0167-injuries.md), [AR-0168](AR-0168-disease-and-outbreaks.md), [AR-0169](AR-0169-treatments-and-resistance.md), [AR-0170](AR-0170-pathogen-puzzle.md) |
| Canon | [0048](../../lore/decisions/0048-food-guarantee.md), [0049](../../lore/decisions/0049-nt7-clock-and-offline-safeguard.md), [0062](../../lore/decisions/0062-no-win-audit-floors.md), [0061](../../lore/decisions/0061-no-unwinnable-states.md) |
| Branch | `test-ar-0172-survival-tests-and-scenario` |
| PR | [#229](https://github.com/abrown5421/astral-reach/pull/229) |

## Context

Survival clocks interact; worst cases need tests.

## Requirements

1. The lowest food roll finishes the opening arc without hunting.
2. A week offline with low food and an outbreak never collapses.
3. Waking never starves by standing order.
4. An `outbreak` scenario.

## Acceptance criteria

- [x] All listed tests pass.
- [x] The scenario loads in the library check.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load `outbreak`.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: `packages/sim/src/survival/worst-cases.test.ts`, the `grant-dev-outbreak` dev action and the `outbreak` scenario.

- **The food guarantee, run through:** the lowest food and NT-7 rolls, every survival clock running, six game years with no hunting: no one starves, food never runs out, no passenger wakes.
- **A week offline, short of food, with an outbreak:** a game month of food, no Medpacs or anything to make them, the deadliest pathogen at its worst start. Over the week favor holds at the offline floor (Unrest at most), the outbreak never rises above Serious, and people are left. Found: canon floors favor, not lives, so the whole awake crew can starve in that week (61 starvation waves, 10 disease deaths), leaving only the 2,500 in cryo; with no way to train passengers as crew until E20, a Commander can come back to empty departments and no food. Reported for a design call.
- **Waking by standing order:** a wake order of 50 a month with about three game years of food, an outbreak and four weeks offline: every wave is fed for the cover time, and none comes once food is gone.
- **`grant-dev-outbreak`** (local and test only): starts an outbreak of a named pathogen, or the galaxy's first that can come by the source, since a real exposure's roll depends on when it's loaded.
- **`outbreak` scenario** (seed `outbreak-1`): the hunting-ground steps, then an unidentified outbreak from a hunt; the library check loads it and checks the view.

Walk (API, local): loaded `outbreak`: a Mild fungal outbreak presenting a cough, two candidates. A culture read slow growth for both, so it didn't split them.
