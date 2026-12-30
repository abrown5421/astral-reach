# AR-0149 — Jump drive stages

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E14 Travel and Nutrillium |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0113](done/AR-0113-unlock-registry.md), [AR-0154](AR-0154-materials-catalog.md) |
| Canon | [0056](../lore/decisions/0056-jump-drive-repair.md), [0066](../lore/decisions/0066-milestones.md) |
| Branch | `feat-ar-0149-jump-drive-stages` |
| PR | |

## Context

The jump drive repairs to stage 1 (15 ly) and upgrades to 50, 250 and 1,000 ly.

## Requirements

1. Drive state: damaged parts (from AR-0174), stage, and max jump range.
2. An `UpgradeJumpDrive` task: Engineering level, milestone (unlock registry: stage 2 at milestone 5, 3 at 10, 4 at 15) and materials (rarer at each stage; invented materials for stage 4).
3. Jump range provider for the star chart (AR-0142).
4. Numbers are provisional entries in the tuning module tagged **Q99** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Stages unlock only with all requirements.
- [ ] Range matches the stage.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
