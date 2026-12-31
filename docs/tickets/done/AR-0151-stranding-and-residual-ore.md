# AR-0151 — Stranding and residual ore

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E14 Travel and Nutrillium |
| Status | Done |
| Size | M |
| Depends on | [AR-0150](AR-0150-jumps.md), [AR-0074](AR-0074-deposits.md) |
| Canon | [0022](../../lore/decisions/0022-stranding-recovery.md), [0062](../../lore/decisions/0062-no-win-audit-floors.md), [0016](../../lore/decisions/0016-nutrillium-and-travel.md) |
| Branch | `feat-ar-0151-stranding-and-residual-ore` |
| PR | [#207](https://github.com/abrown5421/astral-reach/pull/207) |

## Context

Reckless players can get stranded but always have a costly way back.

## Requirements

1. A stranded check: not enough NT-9 for the shortest jump out.
2. Every system's residual ore is enough, through the crude A.R.I. protocol, for one 0.5 kg jump; it regrows to its floor in about 1–2 real days (0062 92d).
3. A stranded event listing the ways out: residual ore (always) and distress beacons (hook to E31).
4. Numbers are provisional entries in the tuning module tagged **Q103** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Every generated system supports one short jump from residual ore.
- [x] Residual ore regrows to its floor.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.

Built with: Stranding and residual ore (`packages/sim/src/travel/residual.ts`, `stranding.ts`; 0022, 0062 92d):

- **Residual ore:** every system holds it at a 200 kg floor. Only what's been taken is stored (state v28 `residualOre`, by system), and it regrows to the floor over 18 game months (about 1.5 real days). It belongs to the system, so every Commander there shares it (a public change).
- **`refine-residual-ore`** (a task, `start-task {kind: 'refine-residual-ore', params: {}}`): Mining and Refining runs A.R.I.'s crude NT-9 protocol. It takes up to 180 kg of ore and makes 0.5 kg NT-9 over 1 game year (a real day), then the usual duration factors. The ore is taken at the start and goes back on `cancel-task`. It's refused under way, or when less than 1 kg is left ("regrows … in about 1–2 real days").
- **Stranded** (the `travel` view part's new `stranded`): the drive is repaired but there's too little NT-9 for the shortest jump out. It shows the NT-9 held and needed, the nearest star, and the ways out: residual ore (always: the ore, the floor, one batch's NT-9 and time) and a distress beacon (a hook, unavailable until E31). A `stranded` event fires when a jump leaves the vessel stranded. `residualOre` shows the system's ore and floor.
- Numbers in tuning, Q103.
- Found: canon's short jump is "0.5 kg, 1–5 light years" (0022), but generated stars sit about 13 ly apart, a 1 kg jump. Out of reach of a 0.5 kg jump, a stranded crew needs two batches with regrowth between, about 2.5 real days. That's slow but never stuck; the solvability test checks it.
- Fixed on the way: `apps/api/src/stores/galaxies.db.test.ts` hit TS2589 (type too deep) with the larger state; a small typed `Promise.all` helper keeps it deferred.

Walk (API, local, `fresh-start`, milestone 2 and the drive repaired by dev action): 2.05 kg NT-9, residual ore 200/200, not stranded. Two 13 ly jumps (1 kg each); the second warned that 0.05 kg would be left. Then stranded: needed 1 kg, nearest star 13 ly, ways out residual ore (200 kg, 0.5 kg a batch, a real day) and the beacon (unavailable). Refining took 180 kg (20 left). A day later: 0.55 kg NT-9, still stranded (it needs 1 kg), ore regrowing (164 kg). Two days on, the ore was back at 200. Postman Travel and Nutrillium (33 requests) passed.
