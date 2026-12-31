# AR-0153 — Travel tests and scenario

| Field | Value |
|-------|-------|
| Type | test |
| Epic | E14 Travel and Nutrillium |
| Status | Done |
| Size | M |
| Depends on | [AR-0146](AR-0146-nutrillium-stock-and-containment.md), [AR-0147](AR-0147-consumable-boosts.md), [AR-0148](AR-0148-in-system-travel.md), [AR-0149](AR-0149-jump-drive-stages.md), [AR-0150](AR-0150-jumps.md), [AR-0151](AR-0151-stranding-and-residual-ore.md) |
| Canon | [0022](../../lore/decisions/0022-stranding-recovery.md), [0062](../../lore/decisions/0062-no-win-audit-floors.md), [0102](../../lore/decisions/0102-the-nutrillium-ladder.md), [0061](../../lore/decisions/0061-no-unwinnable-states.md) |
| Branch | `test-ar-0153-travel-tests-and-scenario` |
| PR | [#209](https://github.com/abrown5421/astral-reach/pull/209) |

## Context

Travel and stranding need solvability and catch-up tests.

## Requirements

1. Every generated system supports an escape jump from residual ore (generator invariant).
2. Decay and incidents are identical across catch-up patterns.
3. A stranded vessel always reaches a jump again.
4. A `ready-to-jump` scenario: a repaired drive with NT-8 and NT-9 in stock.

## Acceptance criteria

- [x] All listed tests pass.
- [x] The scenario loads in the library check.

## Test plan

**Automated:**
- The tests and scenario.

**Manual:**
- Load `ready-to-jump` and jump.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: Travel solvability and catch-up tests (`packages/sim/src/travel/solvability.test.ts`; 0061, 0062 92d, 0022):

- **No dead-end start:** across three galaxies, every Commander's arrival system has a star within the first stage's 15 ly.
- **Residual ore guarantee (generator invariant):** every system within 150 ly of the arrival system (about 400 across three galaxies) holds residual ore at its floor. From any system a drive can reach, residual ore alone reaches the nearest star. Reach is symmetric: a vessel only arrives from a star within its drive's range, so the same drive reaches back out. From a first-stage system that's at most two batches, a few real days.
- **Catch-up:** decay and incidents across five unstable behaviors over 14 days come out identical advanced at once, hourly, and at odd intervals (7, 13, 29, 2, 41 hours).
- **Stranded always jumps again:** in three galaxies, from the arrival system and from a system beyond it, with no crew in Mining and Refining, Engineering or Telemetry, a vessel with no NT-9 refines residual ore until it's no longer stranded, then starts a jump.
- **`ready-to-jump`** (written in AR-0152) loads in the scenario library check.
- Found: isolated systems that only a later drive stage reaches (nearest star 30–50 ly, a 4 kg jump) take 8 batches on residual ore, about 12 real days. That's slow but never stuck; the test bounds every stage at 30 real days. Systems with no star within 15 ly exist, but a first-stage drive can't reach them either.

Walk (API, local): `ready-to-jump` loaded with the drive repaired at stage 1, 30.27 kg NT-8, 5.53 kg NT-9, 2 kg of NT-4 outside containment, and three stars in range (4.4, 10.9 and 14.9 ly for 0.5, 1 and 1 kg). The jump to ZJF-5295 took 0.5 kg; an hour later the vessel and the chart were there, and ZJF-3973, the system left behind, is listed as visited.
