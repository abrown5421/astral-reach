# AR-0076 — Starting regions

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E07 Galaxy generation |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0069](done/AR-0069-star-placement.md), [AR-0074](done/AR-0074-deposits.md) |
| Canon | [0009](../lore/decisions/0009-galaxy-lifecycle-and-encounters.md) (3), [0007](../lore/decisions/0007-galaxy-capacity.md), [0094](../lore/decisions/0094-galaxy-shape-and-generation.md), [galaxy lifecycle](../lore/world/galaxy-lifecycle.md) |
| Branch | `feat-ar-0076-starting-regions` |
| PR | |

## Context

Each galaxy reserves 25 widely spaced starting regions so the arrival and nearby-systems stages are pure PVE, and contact comes at sector scale (0009).

## Requirements

1. Take the 25 starting-region centers chosen from the galaxy shape (AR-0068).
2. Around each center, choose an **arrival system**: a star with a suitable planetary system, checked against AR-0077's guarantees before acceptance (the choice may try candidates in seeded order).
3. Each starting region gets a stable index (1–25) used when Commanders are placed (E09).
4. All numbers are provisional entries in the tuning module tagged **Q115** (AR-0004).
5. Pure and deterministic in `packages/sim`, using only seeded streams (AR-0001, AR-0002); nothing generated is stored ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 5, 6).

## Acceptance criteria

- [ ] 25 regions with minimum spacing in every tested seed.
- [ ] Every arrival system passes AR-0077's checks.

## Test plan

**Automated:**
- Seed regression fixtures: known seeds produce stored expected output.
- Spacing tests over many seeds.

**Manual:**
- None; covered by tests. (The maps that show this arrive in E13.)

## Out of scope

- Placing Commanders into regions (E09).

## Notes

Region centers come from the shape (AR-0068), so deposits can use rarity zones before arrival systems are chosen; this keeps the dependencies one-way.
