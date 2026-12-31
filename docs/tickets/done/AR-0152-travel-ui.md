# AR-0152 — Travel UI

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E14 Travel and Nutrillium |
| Status | Done |
| Size | L |
| Depends on | [AR-0150](AR-0150-jumps.md), [AR-0151](AR-0151-stranding-and-residual-ore.md), [AR-0143](AR-0143-system-map-and-body-panel.md) |
| Canon | [0017](../../lore/decisions/0017-travel-and-jump-drive.md), [0101](../../lore/decisions/0101-finishing-the-tickets-and-defaults.md) |
| Branch | `feat-ar-0152-travel-ui` |
| PR | [#208](https://github.com/abrown5421/astral-reach/pull/208) |

## Context

Travel happens from the system map and the star chart.

## Requirements

1. Plot a course on the system map with NT-8 cost and time; thruster option with its time.
2. Jump from the star chart: range ring, preview with costs and stranding warning, a 1–3 minute countdown, cancel.
3. Nutrillium panel: stock per behavior, containment use, decay, vent controls.
4. Glossary terms exactly; accessibility baseline ([0092](../../lore/decisions/0092-web-client-conventions.md)).

## Acceptance criteria

- [x] Course and jump flows work end to end.
- [x] Warnings show before risky jumps.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `ready-to-jump`, plot a course, jump, cancel a jump, vent byproducts.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: Travel UI (`apps/web/src/system/travel.tsx`, `RangeRing.tsx`, `apps/web/src/nutrillium/NutrilliumPanel.tsx`; 0017, 0101, 0092):

- **Courses (System panel):** a body's panel has a Travel section while the vessel is in its system. It offers "Plot course on NT-8" with the NT-8 cost and time, and "Plot course on Conventional Thrusters" with its time and no NT-8. Why a course can't start shows beside the buttons, NT-8 is held back when there isn't enough, and a course under way shows its countdown and Cancel course. The map draws the vessel beside the body it orbits (near the star while holding or under way), and the vessel's panel says where it is.
- **Jumps (Local Star Chart):** the jump drive's stage and range (and damaged parts until repaired); a range ring with each star where it lies; and a Jump column with the NT-9 cost, what's left after, the stranding warning before a risky jump, and why a jump can't start. A jump under way shows the 1–3 minute countdown and Cancel jump. Stranded shows a warning with the ways out, and Refine residual ore starts the crude protocol.
- **Nutrillium panel** (new, on the HUD from the start): stock per behavior (held, contained, outside, the half-life outside), containment in use and what spills past it, Vent all for each unstable behavior, the vent order, and the boosts with whether each is ready. The Overview warns when stock sits outside containment.
- **Sim view changes:** the travel part names the task under way (`underWay.taskId`, `jumping.taskId`) so it can be cancelled; jump previews say whether they're `affordable`; `residualOre.problem`; each charted star has an `offset` in light-years for the ring.
- **Scenario `ready-to-jump`** (written here for the walk; AR-0153 adds its checks): a repaired drive, the Local Star Chart, NT-8 and NT-9, and 7 kg of NT-4 against 5 kg of containment.
- **Found and fixed:** after a jump, the system left behind lost "visited" (only the vessel's presence made the arrival system visited), so the chart showed it as "Not yet". A jump now records the visit to the system it leaves.
- Design calls (provisional): the Nutrillium panel is a vessel-stage panel every Commander has from the start (canon's 81f list names no Nutrillium panel), listed after Favor; Refine residual ore stays available when not stranded.

Walk (browser, headless, local, `ready-to-jump`): the Overview showed the Nutrillium card. The panel listed the nine behaviors (NT-4: 7 kg held, 5 contained, 2 outside); Vent all Echo emptied containment (0 of 5 kg). On the System panel a planet's Travel section offered NT-8 (2 kg, 1 h 49 min of game time) and the thrusters (8 months 23 days). The NT-8 course counted down, and an hour later the map drew the vessel at the planet, with "The vessel orbits ZJF-3973 b." The Local Star Chart drew the ring with three stars (4.4, 10.9 and 14.9 ly) and their jumps (0.5, 1 and 1 kg NT-9). A jump counted down from 1 min 12 s, other jumps were held back ("already under way"), and Cancel jump ended it. A second jump arrived: the System panel showed ZJF-5295, and after the fix the chart lists the system left behind as visited. Postman Travel and Nutrillium (33) and Surveying (30) passed.
