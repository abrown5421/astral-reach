# 0067 — Hands-on play: the Commander does, not waits

Status: Accepted, amended by [0078](0078-puzzle-layers.md) (terraforming plans aren't reusable)
Date: 2026-12-15
Area: Design principle
Related: [0002](0002-time-model.md), [0059](0059-combat.md), [0060](0060-refining.md), [0061](0061-no-unwinnable-states.md), [0068](0068-logistics.md)

## Context
The shared galaxy needs real-time timers: one clock for everyone, a stateless API, lazy resolution. Left alone, that makes much of the game "start a timer and come back": the idle-game pattern, with the player as a spectator. The developer finds refining more engaging than anything else so far, because the player manipulates settings within bounds and works out the answer by guess and check. The developer wants that feeling across the game, so the Commander is actually doing something.

## Decision
The goal isn't fewer timers. It's to put the player's thinking at the start of each timer and make what comes back worth reading.

**P1. Two layers for every major system.**
- **Baseline:** an A.R.I. standard method that always works, slowly or at extra cost. Puzzles never gate survival (rule 11), as the A.R.I. Standard Protocols do for refining.
- **Hands-on layer:** a seeded discovery puzzle, solved by guess and check within bounds, that finds better ways: faster, cheaper, cleaner, stronger.

**P2. Solve once, reuse forever.** Each puzzle produces a **saved artifact** (a Process, a Route, a Genome design, a terraforming plan). Artifacts are tradeable and survive succession. In the late game, when control shifts to policies, the Commander keeps discovering new things and applies what they've solved across holdings; they never redo the same puzzle for every holding.

**P3. A different kind of puzzle for each system.** No game of sliders everywhere:

| System | Puzzle type | Status |
|---|---|---|
| Refining | Searching a space of settings | Done ([0060](0060-refining.md)) |
| Logistics | Designing routes through a hidden landscape | Done ([0068](0068-logistics.md)) |
| Terraforming | Balancing a world model with feedback (gas mix, reflectivity, water) without a runaway | Done ([0078](0078-puzzle-layers.md)) |
| Surveying | Finding things in space: place scans, read signal strength, track the vein | Done ([0078](0078-puzzle-layers.md)) |
| Genetics | Fitting traits into the stability budget, then test-growing | Done ([0078](0078-puzzle-layers.md)) |
| Medicine | Deduction: identify a pathogen in limited tests | Done ([0078](0078-puzzle-layers.md)) |
| Combat | Optional PVE-only puzzles | Done ([0059](0059-combat.md)) |

**P4. Puzzle rules.**
- Asynchronous: no reflexes, no time pressure.
- Seeded per galaxy; answers checked by the server.
- No real-money shortcuts (rule 6).
- Never required to survive (rule 11).

**P5. Timers come back with information.** Every result includes a readout that shapes the next move; long timers get decision events partway through. Waiting becomes a series of experiments, not dead time.

## Alternatives considered
- **Fewer, shorter timers:** breaks the shared clock and the one-real-day-per-game-year scale.
- **Puzzles that must be solved to progress:** traps players without the skill or time (rule 11).
- **One puzzle type reused everywhere:** becomes a chore.
- **Puzzles repeated per holding:** doesn't scale to a late game run by policy.

## Consequences
- Every new system is designed with a baseline and a hands-on layer, and checked against P1–P5.
- Already-locked systems gain puzzle layers when designed further: terraforming ([0065](0065-the-home-world.md)), surveying ([0054](0054-exploring-a-system.md)), genetics ([0063](0063-genetics.md)), medicine ([0041](0041-disease-and-medicine.md)). Open question Q98.
- Added to CLAUDE.md as shared-galaxy design rule 12.
