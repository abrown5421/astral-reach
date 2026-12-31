# AR-0143 — System map and body panel

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E13 Exploring and surveying |
| Status | Done |
| Size | L |
| Depends on | [AR-0133](AR-0133-system-sweep.md), [AR-0134](AR-0134-survey-levels.md), [AR-0135](AR-0135-estimates-and-capability.md), [AR-0136](AR-0136-survey-events.md), [AR-0141](AR-0141-naming-bodies.md), [AR-0142](AR-0142-local-star-chart.md), [AR-0059](AR-0059-map-foundation.md) |
| Canon | [0054](../../lore/decisions/0054-exploring-a-system.md), [0100](../../lore/decisions/0100-surveying-details.md), [0045](../../lore/decisions/0045-ship-to-civilization.md), [0092](../../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0143-system-map-and-body-panel` |
| PR | [#199](https://github.com/abrown5421/astral-reach/pull/199) |

## Context

The system map is where the Commander explores.

## Requirements

1. System map on the map foundation (AR-0059): star, known bodies with designations and names, orbits, the vessel.
2. Body panel: known facts by level, estimates with ranges, survey actions with time and requirements, naming when allowed.
3. Sweep action with its readout; survey finds shown as events.
4. Local star chart view from milestone 2.
5. Glossary terms exactly; accessibility baseline (0092).

## Acceptance criteria

- [x] Only known bodies and facts appear.
- [x] Survey and sweep actions start from the map.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `survey-ready`, sweep, scan a planet, skip time, read estimates, name a body.

## Out of scope

- Sector and galaxy maps (later epics).

## Notes

Estimates should read naturally ("roughly 2,000–6,000 t").

Built with: System map and body panel (`apps/web/src/system/`; 0054, 0100, 0045, 0092):

- **System panel** (Vessel stage, shortcut 2, after the Bridge): the system map on the shared map (AR-0059): the star, every known body labeled with its name or designation, orbits, and the vessel. The layout (`layout.ts`) is a diagram: orbits evenly spaced in order (real orbits run from hundredths of an AU to dozens), moons ringed around their planet, each body's angle seeded from its ID. Labels that would overlap one already drawn are skipped; the list beside the map names everything. Other known systems can be opened from a list.
- **Map foundation:** `MapView` takes an optional `underlay` drawn under the objects (the orbits).
- **Body panel:** kind, size, orbit and period, survey level and capability; then only what the level reveals: type, gravity, temperature, atmosphere (1); regions, hazards, life signs, deposits with their estimate text (2); species and landing sites (3); Scan Points left. Survey buttons with base time and departments, disabled with the reason when something stops them ("There is nowhere to land on …"); "Repeat" for done levels. A naming form when the Commander holds the right; refusals show beside it.
- **System Sweep** starts from the map's header. **Latest readouts** under the map: the last three finished sweeps and surveys from the feed.
- **Feed:** `task-completed` now reads its readouts (a sweep's finds and "More may remain", a survey's hint, a Core Sample's line); new texts for `survey-find` (cue `explore-discovery`, a UL attack warns), `naming-right-earned`, `body-named`; an Orbital Scan starting plays `explore-scan` and a Ground Survey landing `explore-survey-landing` (0122).
- **Local Star Chart** Detail view: the stars in range with type, distance and whether visited or charted; before milestone 2 it says the Survey milestone brings it.
- **Sim:** each known body gains `surveys` (each level's base time, departments and `problem`, from the same check the task uses, `surveyProblem`); the knowledge part gains `sweepDuration`. Survey task names now use the glossary's capitals (Orbital Scan, Detailed Survey, Ground Survey, Scan Point).
- Design calls: the map is a diagram, not to scale; the vessel holds station by the star until in-system travel (E14); durations show game time, as the Departments panel does; star type shows the class (the color is implied).

Walk (browser, headless Chrome against the local API and web dev server, `fresh-start`; `survey-ready` comes with AR-0145): the map showed PMG-0445 A, six planets and the vessel; Start a System Sweep, skip 3 hours, reload: 36 objects (moons and a comet found). Chose PMG-0445 c, Start Orbital Scan, skip 3 hours: the panel showed type super earth, 1.8 g, 383 K, a toxic 0.64 bar sulfur dioxide atmosphere, and Latest readouts "Orbital Scan of PMG-0445 c: Strong signals below: a detailed survey should map several deposits."; named it Halcyon: the map listed "Halcyon (PMG-0445 c), planet" and the feed "PMG-0445 c is now named Halcyon." The Local Star Chart showed its milestone 2 notice. No console errors. Estimates were checked in component tests (a detailed survey needs more walk time). `npm run e2e`: the milestones test failed once ("closed events stay closed": the last close raced the reload) and passed on two reruns: flaky.
