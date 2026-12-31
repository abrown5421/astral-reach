# AR-0148 — In-system travel

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E14 Travel and Nutrillium |
| Status | Done |
| Size | M |
| Depends on | [AR-0146](AR-0146-nutrillium-stock-and-containment.md) |
| Canon | [0017](../../lore/decisions/0017-travel-and-jump-drive.md), [0062](../../lore/decisions/0062-no-win-audit-floors.md), [0068](../../lore/decisions/0068-logistics.md) |
| Branch | `feat-ar-0148-in-system-travel` |
| PR | [#204](https://github.com/abrown5421/astral-reach/pull/204) |

## Context

NT-8 moves the vessel within a system; without it the vessel can still crawl anywhere, slowly.

## Requirements

1. The vessel's location (orbiting a body, or in transit) replaces the location provider used by surveying (AR-0134).
2. A `PlotCourse` command (Telemetry plots, Engineering executes): NT-8 cost from the AU table, short travel time.
3. **Conventional thrusters:** any body is reachable with no NT-8, very slowly (about 1–3 real days across the system) (0062 92c).
4. A Route hook for in-system gravity assists (E22) that can only lower the table cost.
5. Numbers are provisional entries in the tuning module tagged **Q97** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Courses cost NT-8 from the table.
- [x] Thrusters always work with zero NT-8.
- [x] Surveys use the real location.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: In-system travel (`packages/sim/src/travel/`; 0017, 0101, 0062 92c, travel.md):

- **The vessel's location** (galaxy state v26, `vessels`): the system it's in and the body it orbits. A Commander with no entry holds near the stars of their arrival system. While a course is under way the vessel orbits nothing. `VESSEL_LOCATION` replaces the surveying stand-in in the game rules.
- **Surveys use it:** detailed and ground surveys, Scan Points and Core Samples need the vessel orbiting their body (0054 8c); an Orbital Scan and a System Sweep work from anywhere in the system. Those checks now report the body's own facts first (nowhere to land, no surface, plot out of range, no scan points) and the vessel's position last.
- **`plot-course`** (a task, started with `start-task`): Engineering leads (it executes), Telemetry supports (it plots) (0101). Params: `bodyId` (a found body in the system) and `drive`, which is `nt-8` (the default) or `conventional-thrusters`.
  - **NT-8:** the AU table's price (A.R.I. Standard Navigation, settled 0017), taken at the start and given back if the course is cancelled (the vessel stays put). Time: an hour of game time to get under way, then 1 AU per 11 game minutes (about 75% of light speed), so seconds to a minute of real time.
  - **Conventional Thrusters:** no NT-8 ever; about 4 real hours per AU, at least 2 real hours and at most 3 real days, so about 1–3 real days across a system (0062 92c).
  - Refused: an unfound body, the body it orbits, a second course while under way, and leaving while a survey, Scan Point or Core Sample is running at the body.
  - The usual duration factors apply (Engineering's crew, head, level, morale).
- **Distances:** the gap between orbits around the stars, plus the legs out to and in from moons; from near the stars, the body's orbit.
- **Route hook** for E22 (gravity assists, transfer windows): `routeCost` can only lower the table price, never raise it.
- A `travel` view part: the location, the course under way, and every found body with its distance, NT-8, NT-8 time, thruster time, why no course can start there now, and whether the NT-8 is there.
- Numbers in tuning (the table settled 0017; speeds Q97). The `survey-ready` scenario now flies to BNP-0728 b on NT-8 before its Detailed Survey; the Postman Surveying folder plots a course before its detailed survey.
- Design calls (provisional): the vessel arrives holding near the stars, so the first trip is the body's orbit distance; trips longer than 100 AU cost the last row (20 kg); NT-8 speed (11 game minutes per AU plus an hour getting under way) and thruster pace (60 game days per AU, 2 real hours to 3 real days); a cancelled course turns back with its NT-8 refunded; the vessel can't leave mid-survey.
- Until the travel UI (AR-0152), the browser can't plot courses: a Detailed Survey in the web app shows "plot a course there" (the API, Postman and scenarios can).

Walk (API, local, `fresh-start`): the travel part showed the vessel near the stars of PMG-0445 with 21.22 kg NT-8 and six planets from 0.033 AU (1 kg, 0.2 real min; 2 real hours on thrusters) to 6.704 AU (4 kg, 0.4 real min; 26.4 real hours on thrusters). A detailed survey from afar was refused (403, "plot a course there"); a course on NT-8 to the nearest took 1 kg and ended in 8 s; an hour later the vessel orbited it and the detailed survey started; plotting away mid-survey was refused (403). Postman: Surveying (30 requests) and Travel and Nutrillium (18 requests) passed.
