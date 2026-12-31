# AR-0149 — Jump drive stages

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E14 Travel and Nutrillium |
| Status | Done |
| Size | M |
| Depends on | [AR-0113](AR-0113-unlock-registry.md), [AR-0154](../AR-0154-materials-catalog.md) |
| Canon | [0056](../../lore/decisions/0056-jump-drive-repair.md), [0066](../../lore/decisions/0066-milestones.md) |
| Branch | `feat-ar-0149-jump-drive-stages` |
| PR | [#205](https://github.com/abrown5421/astral-reach/pull/205) |

## Context

The jump drive repairs to stage 1 (15 ly) and upgrades to 50, 250 and 1,000 ly.

## Requirements

1. Drive state: damaged parts (from AR-0174), stage, and max jump range.
2. An `UpgradeJumpDrive` task: Engineering level, milestone (unlock registry: stage 2 at milestone 5, 3 at 10, 4 at 15) and materials (rarer at each stage; invented materials for stage 4).
3. Jump range provider for the star chart (AR-0142).
4. Numbers are provisional entries in the tuning module tagged **Q99** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Stages unlock only with all requirements.
- [x] Range matches the stage.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: Jump drive stages (`packages/sim/src/travel/drive.ts`; 0056, 0088, 0066):

- **Drive state** (galaxy state v27, `jumpDrives`): its stage (1–4) and the parts still damaged. The seven parts that can arrive damaged are listed with their names (0056 38a, 0088 87a). A Commander with no entry has the drive as it arrived: stage 1, with the containment chamber and navigation calibration damaged (always damaged, 0056 38b).
- **Stand-in until AR-0174 (E17):** the seed's two extra picks, severities and the repairs themselves aren't built, so for now only the dev action `repair-dev-jump-drive` (a part, or all) repairs the drive. `repairJumpDrivePart` is ready for AR-0174.
- **`upgrade-jump-drive`** (Engineering): stage 2 (50 ly), 3 (250 ly), 4 (1,000 ly). Refused until the drive is repaired, then until the milestone (5, 10, 15, from the unlock registry), then until the Engineering level (2, 3, 4). One upgrade at a time; base time about 1, 2 and 3 real days.
- **Materials:** rarer at each stage (stage 2: cobalt and nickel ore; stage 3: platinum-group and rare earth ore; stage 4: Zephyrium and Hadalite, 0074), as tuning data shown in the view. Until the materials catalog (AR-0154, E15) gives tasks a way to take them, a hook takes none.
- **Jump range provider:** the local star chart (AR-0142) now shows the drive's range instead of the stage-one stand-in.
- A `jumpDrive` view part: stage, range, repaired, damaged parts, and the next stage with its milestone, Engineering level, materials, base time and what stops it now.
- Numbers in tuning (ranges settled 0056, upgrades Q99).
- Design calls (provisional): upgrades need the drive repaired; the Engineering levels (2, 3, 4) and upgrade times; the materials; the range shows even while the drive is broken (for planning).

Walk (API, local, `fresh-start`): the view showed stage 1, 15 ly, the two damaged parts and stage 2's needs. Upgrading the broken drive: 403. The dev repair of one part: 200; again: 422; all: 200. Upgrade before milestone 5: 403 "Stage 2 needs milestone 5 (Small Colony)." After granting milestone 5: 403 "Stage 2 needs Engineering level 2." After raising Engineering to 2, the upgrade started; two days later the drive was stage 2 at 50 ly, and the star chart's range went from 15 to 50 ly (1 star to 8). Postman Travel and Nutrillium (22 requests) passed.
