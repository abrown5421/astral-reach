# 0061 — No unwinnable states

Status: Accepted
Date: 2026-12-14
Area: Design + Technical
Generalizes: CLAUDE.md shared-galaxy rule 9 ([0014](0014-founding-the-home-world.md), [0017](0017-travel-and-jump-drive.md), [0022](0022-stranding-recovery.md))
Related: [0029](0029-favor-system.md), [0048](0048-food-guarantee.md), [0049](0049-nt7-clock-and-offline-safeguard.md), [0050](0050-losing-the-vessel.md)

## Context

The game now has many interlocking systems: food and NT-7 clocks, refining, combat, disease, favor, departments, crew losses, derelict choices. Each one is fair on its own, but together they could combine into a state the player can't recover from. The developer wants the game to be challenging and thought-provoking, but never unwinnable.

## Decision

**No mechanic, alone or in combination, may create a no-win state.** A player can fall far behind, lose time and materials, and suffer for bad choices, but there is always a way forward. Shared-galaxy rule 9 (no dead-end starts, no permanent stranding) becomes one case of this general rule.

### The checks every mechanic must pass
1. **A way out.** Every pressure (a clock, a shortage, a loss) has at least one recovery path, even if it's slow or costly.
2. **Floors.** Resources the player needs to recover (crew in a department, the vessel, residual ore, the fallback refining protocol) can be reduced but never reach zero in a way that blocks recovery.
3. **Stacking.** A new mechanic is checked against the existing ones: can several bad outcomes together cut off every way out? Worst cases are combined deliberately.
4. **Offline safety.** No combination can produce a no-win state while the player is away ([0049](0049-nt7-clock-and-offline-safeguard.md)).
5. **Puzzles and skill never gate survival.** Every puzzle or skill challenge has a slower route around it ([0059](0059-combat.md), [0060](0060-refining.md)).
6. **Choices can hurt, not trap.** A bad choice may cost a lot; it must not lock the player out of every future path.

### The one intended loss
Losing all favor with your own people still ends the game ([0029](0029-favor-system.md)). It must always be **visible, warned about, and reversible until the end** (Q56), and it can't be caused by absence (0049).

### In development
- Every new design is reviewed against these checks before it's accepted, and decision records note any floors or ways out they rely on.
- `packages/sim` gets **solvability tests**: generator invariants (e.g. every arrival system holds enough ore for the crude NT-9 protocol), worst-case scenarios that stack bad outcomes, and checks that a way forward still exists.
- Playtesting watches for states that are technically recoverable but feel hopeless; those count as failures too.

## Consequences
- CLAUDE.md gains shared-galaxy rule 11 and a testing rule.
- Existing systems get an audit for stacking risks (Q92).
