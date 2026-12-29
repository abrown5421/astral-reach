# AR-0078 — Sites

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E07 Galaxy generation |
| Status | Done |
| Size | M |
| Depends on | [AR-0076](AR-0076-starting-regions.md) |
| Canon | [0094](../../lore/decisions/0094-galaxy-shape-and-generation.md) (G5, G6), [0021](../../lore/decisions/0021-opening-arc.md), [0057](../../lore/decisions/0057-the-arrival-derelict.md), [0080](../../lore/decisions/0080-the-line-of-defection.md) (55d), [glossary: Site](../../lore/glossary.md) |
| Branch | `feat-ar-0078-sites` |
| PR | [#116](https://github.com/abrown5421/astral-reach/pull/116) |

## Context

Places of interest are placed by generation, each with its own seed; their contents are defined by their own systems (0094 G6).

## Requirements

1. A **derelict** site in every arrival system (0021), reachable, with a seed for E19.
2. **Ruins** and **anomalies** across the galaxy at tuned rates, rarer near starts, each with a seed and a kind (for later epics).
3. **7–12 A.R.I. Stations** per galaxy (0080): spread across the disc, never inside a starting region and at least a minimum distance from every start (0094 G5), each in a system with a suitable body or orbit.
4. Sites are queryable by system and by area.
5. Sites are generated content: never stored; only changes to them are (0080 says the same for Stations).
6. All numbers are provisional entries in the tuning module tagged **Q115** (AR-0004).
7. Pure and deterministic in `packages/sim`, using only seeded streams (AR-0001, AR-0002); nothing generated is stored ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [x] Every arrival system has a derelict site.
- [x] Station count and spacing rules hold across seeds.
- [x] Ruins and anomalies follow their rates.

## Test plan

**Automated:**
- Seed regression fixtures: known seeds produce stored expected output.
- Placement tests over many seeds.

**Manual:**
- None; covered by tests. (The maps that show this arrive in E13.)

## Out of scope

- Site contents (E19 derelicts, E26 Stations, later epics for ruins and anomalies).

## Notes

Old Commander holdings that decay into derelicts (0010) are stored changes, not generated sites.

Built with: Built `createSiteMap` (`space/sites.ts`): every Site has its own seed for the system that fills it. A derelict orbits a body (seeded pick) in every arrival system. 7–12 A.R.I. Stations (0080) are spread over the disc, at least 700 ly from every start and 1,500 ly from each other (relaxing in 10% steps if no layout fits), each snapped to a real system and orbiting its largest body. Each system rolls for a ruin (on a body with a surface; kinds settlement, outpost, wreck field, since canon has no precursor race) and an anomaly (gravitational, radiation, signal), more often farther from the starts. Queries: `inSystem(system)` and `within(point, radius)`. Found while testing: no system is ever more than about 1,500 ly from its nearest start, so AR-0074's Rarity Zone cuts (250/800/1,600) left the remote zone empty; retuned to 250/600/1,000 ly, which splits systems roughly 4/25/40/30%, with a test that every zone holds a fair share. Defaults where canon is silent: the ruin and anomaly kinds and rates, Station clearance and spacing (numbers belong to Q106), the derelict's and Station's host bodies.
