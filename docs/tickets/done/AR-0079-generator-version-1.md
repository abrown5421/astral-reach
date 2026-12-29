# AR-0079 — Generator version 1

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E07 Galaxy generation |
| Status | Done |
| Size | S |
| Depends on | [AR-0068](AR-0068-galaxy-shape-and-sectors.md), [AR-0069](AR-0069-star-placement.md), [AR-0070](AR-0070-stars.md), [AR-0071](AR-0071-planetary-systems.md), [AR-0072](AR-0072-body-physics-and-habitability.md), [AR-0073](AR-0073-regions.md), [AR-0074](AR-0074-deposits.md), [AR-0075](AR-0075-names-and-designations.md), [AR-0076](AR-0076-starting-regions.md), [AR-0077](AR-0077-arrival-system-guarantees.md), [AR-0078](AR-0078-sites.md) |
| Canon | [0051](../../lore/decisions/0051-dev-workflow-and-testing.md), [0004](../../lore/decisions/0004-seeded-generation.md), [0094](../../lore/decisions/0094-galaxy-shape-and-generation.md) |
| Branch | `feat-ar-0079-generator-version-1` |
| PR | [#117](https://github.com/abrown5421/astral-reach/pull/117) |

## Context

Galaxies pin their generator version (AR-0006). With spatial generation complete, it's registered as version 1 with fixtures, so any change that alters output is caught.

## Requirements

1. Register generator version 1 in the registry (AR-0006), bundling AR-0068 – AR-0078.
2. Fixtures for a few known seeds: galaxy shape summary, one sector's systems, one full system with bodies, regions and deposits, starting regions and sites.
3. A speed budget: generating one full system (bodies, regions, deposits) stays well within a request; recorded in a test.
4. Document that later epics adding galaxy-wide landscapes register them under this version before any real galaxy exists, or under a new version after.

## Acceptance criteria

- [x] Version 1 is registered and selected for new galaxies.
- [x] Fixtures pass; changing any generator fails them.
- [x] The speed budget holds.

## Test plan

**Automated:**
- Seed regression fixtures: known seeds produce stored expected output.
- A performance test.

**Manual:**
- None; covered by tests. (The maps that show this arrive in E13.)

## Out of scope

- Later landscapes (their epics).

## Notes

Until the first real galaxy exists, version 1 can still change with fixture updates; after that, it's frozen.

Built with: Generator version 1 now bundles spatial generation: `Generator` gained `space.galaxy(galaxySeed)`, which for v1 is `createGalaxyGeneration` (`space/galaxy.ts`): the shape, star field, starting regions, sites, and per system its detail, Designations and deposits (arrival systems with their top-ups), each made lazily and cached for the object's life (make one per request). Version 1's fingerprint gained a `space` summary for the three fingerprint seeds (shape, the first arrival's sector, that full system with bodies, regions and deposits, starting regions and sites), each with a hash of the full content with numbers rounded to 9 significant digits; the seed and RNG parts of the fixture are unchanged. Changing any generator or the tuning that feeds it now fails the fixture. Version 1 was already current for new galaxies. Speed budget: about 1–2 ms per full system locally (bodies, physics, regions, deposits, Designations), tested under 100 ms; starting regions cost about 0.5 s once per galaxy. The registry header and sim README document that later landscapes join version 1 only while no real galaxy exists, and a new version after. Note for later: an API request that needs `isArrival` or deposits pays the starting-region cost; a per-galaxy cache or storing the 25 arrival system IDs at galaxy creation may be worth a ticket when E09 places Commanders.
