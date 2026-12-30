# AR-0116 — Milestone panel

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E11 Milestones |
| Status | Done |
| Size | L |
| Depends on | [AR-0113](AR-0113-unlock-registry.md), [AR-0114](AR-0114-milestone-visibility.md), [AR-0115](AR-0115-milestone-events-and-text.md), [AR-0056](AR-0056-hud-frame.md) |
| Canon | [0066](../../lore/decisions/0066-milestones.md), [0098](../../lore/decisions/0098-milestone-numbers-and-the-translocator.md), [0092](../../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0116-milestone-panel` |
| PR | [#171](https://github.com/abrown5421/astral-reach/pull/171) |

## Context

Players need to see where they stand and what comes next.

## Requirements

1. A milestone panel: current milestone and stage; for the next one, the core requirement and each path with progress per criterion and a mark when 2 of 3 are met; what it unlocks.
2. A ladder view of all 21 with awarded dates; unearned future milestones show names and unlocks.
3. The milestone event modal: shows the first queued event, closing it opens the next.
4. Glossary terms exactly; accessibility baseline (0092).

## Acceptance criteria

- [x] Progress matches the sim's criteria.
- [x] Queued events show one at a time.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `milestone-ladder`, close three queued events in order, check progress.

## Out of scope

- Per-system progress screens.

## Notes

Show the 2-of-3 rule plainly; players should see any two paths will do.

Built with: The sim's new `milestones` view part (`milestones/progress.ts`) feeds the panel:

- the current milestone and its stage;
- for the next milestone, every core and path criterion with its value, target and whether it's met;
- the paths met out of the 2 needed;
- what the next milestone unlocks;
- the ladder of 21, each with its award time and its unlocks.

The criteria are read through the same measure providers the engine awards by. A test checks that the part matches the engine's values, criterion by criterion.

The web client (`apps/web/src/milestones/`):

- **The Milestones panel** (vessel stage, after Departments):
  - it shows the current milestone and the next one;
  - it states the 2-of-3 rule plainly ("No path is required: any 2 will do") with an "N of 2 met" count;
  - it lists the unlocks and the ladder, with game dates for awarded milestones and names and unlocks for the rest.
- **The milestone event modal:**
  - it shows the first open event: the text, what it unlocked and A.R.I.'s message;
  - "Continue" sends `close-milestone-event`, and then the next event opens;
  - it waits while an unlock notice or the help dialog is open.
- **The HUD bar** names the current milestone instead of a fixed "Expedition".

The AR-0114 leak test scanned the whole view for "Outpost". The viewer's own ladder now names all 21, so the scan leaves out that part, and the test checks separately that the part belongs to the viewer.

Walk: the Playwright test `milestones.spec.ts` loads `milestone-ladder`. It closes the Home System notice, then Expedition, Survey, Landfall and Settlement in order. It checks that the panel shows 4: Settlement, with Small Colony next and 21 ladder rows, and that the events stay closed after a reload. The other e2e flows now close Expedition first.

Fix found in CI: a view GET records the visit, so the view a command returns counts from this visit and has an empty "while you were away" report. Closing the Expedition event on arrival wiped the report before the player read it. That was true of any command before, but every returning Commander now meets it at once. The report (`hud/report.ts`) now holds the events it has received until they're dismissed. A HUD test covers a command that returns an empty report.
