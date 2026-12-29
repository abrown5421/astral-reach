# AR-0079 — Generator version 1

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E07 Galaxy generation |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0068](done/AR-0068-galaxy-shape-and-sectors.md), [AR-0069](done/AR-0069-star-placement.md), [AR-0070](done/AR-0070-stars.md), [AR-0071](done/AR-0071-planetary-systems.md), [AR-0072](done/AR-0072-body-physics-and-habitability.md), [AR-0073](done/AR-0073-regions.md), [AR-0074](done/AR-0074-deposits.md), [AR-0075](done/AR-0075-names-and-designations.md), [AR-0076](done/AR-0076-starting-regions.md), [AR-0077](done/AR-0077-arrival-system-guarantees.md), [AR-0078](done/AR-0078-sites.md) |
| Canon | [0051](../lore/decisions/0051-dev-workflow-and-testing.md), [0004](../lore/decisions/0004-seeded-generation.md), [0094](../lore/decisions/0094-galaxy-shape-and-generation.md) |
| Branch | `feat-ar-0079-generator-version-1` |
| PR | |

## Context

Galaxies pin their generator version (AR-0006). With spatial generation complete, it's registered as version 1 with fixtures, so any change that alters output is caught.

## Requirements

1. Register generator version 1 in the registry (AR-0006), bundling AR-0068 – AR-0078.
2. Fixtures for a few known seeds: galaxy shape summary, one sector's systems, one full system with bodies, regions and deposits, starting regions and sites.
3. A speed budget: generating one full system (bodies, regions, deposits) stays well within a request; recorded in a test.
4. Document that later epics adding galaxy-wide landscapes register them under this version before any real galaxy exists, or under a new version after.

## Acceptance criteria

- [ ] Version 1 is registered and selected for new galaxies.
- [ ] Fixtures pass; changing any generator fails them.
- [ ] The speed budget holds.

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
