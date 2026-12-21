# 0036 — Quick resolutions, batch 1

Status: Accepted
Date: 2026-12-11
Area: Design, Lore
Amends: [0017](0017-travel-and-jump-drive.md) (starting amounts), [0019](0019-commander-death-and-successors.md) (starting age), [0029](0029-favor-system.md) (where rebellion starts), [0031](0031-hosting.md) (notifications gap), [0032](0032-life-layers-and-enclaves.md) (wildlife name, personalities)

## Context
A batch of small open questions answered together: Q62, Q50, Q60, Q58, Q42, part of Q41, part of Q56, and part of Q43.

## Decision

### Q62: Unclassified Life, or "Ferals"
- The **official A.R.I. name** for non-intelligent, non-civilized life is **Unclassified Life (UL)**; plural **ULs**.
- The **slang** used by crews and colonists is **Ferals**.
- "Wildlife" (the working term) is retired.
- *Use:* code identifiers and system text (reports, scans, A.R.I. messages) use Unclassified Life / UL. Crew dialogue and flavor text may say Ferals.

### Q50: Earth
- **Earth is still there.** Global warming has made it **nearly uninhabitable without equipment.** The air is too smoggy to breathe unaided.
- The humans who remain live **underground, deeper toward the planet's core.**
- **Earth is A.R.I.'s stronghold.** A.R.I. dispatches all of its forces, including enforcement battalions, from Earth.
- Earth's remaining people are A.R.I.'s. This keeps [0032](0032-life-layers-and-enclaves.md): the only humans are A.R.I., the Commanders, and their people.

### Q60: Enclave personalities
- **The seed picks the archetype and rolls the traits** (procedural, in `packages/sim`).
- **The writing layer describes them** ([0035](0035-ai-characterization.md)): AI text, or template text as the fallback.
- **Physics should feel real.** A world's environment shapes the life that evolved there (e.g. very high gravity produces dense, low-to-the-ground species). This is a **generation rule in the seed**, not something left to the AI: the sim derives species traits from their home world's physical conditions, so the facts are consistent and the rules can use them. The writing layer receives the environment and the traits and explains one through the other.

### Q58: no offline notifications
- Players are **not notified** while away. They log in to see what happened.
- No scheduled job is needed; the gap noted in [0031](0031-hosting.md) is closed by choice.

### Q42: travel costs and starting supply
- **Both cost tables are confirmed** (NT-8 and NT-9, in [travel](../mechanics/travel.md)).
- **Starting supply is random, from the seed, to two decimal places:**
  - **NT-8:** 20.00–30.00 kg
  - **NT-9:** 1.00–3.00 kg
  - e.g. 27.29 kg NT-8 and 1.82 kg NT-9.

### Q41 (part): the first Commander's starting age
- **Random from the seed, between 28 and 40** game years.
- At 1 real day = 1 game year, the first Commander reaches 80 (when death becomes possible) after about 40–52 real days.

### Q56 (part): where rebellion starts
- Rebellion **starts at the farthest holdings** and **grows toward the home world** as the Commander loses favor. Consistent with hold strength ([0011](0011-home-world-and-hold-strength.md)).

### Q43 (part): the arrival derelict
- The derelict is **another A.R.I. exodus ship that didn't make it.**
- It **has defenses.** Reaching its jump drive parts is never as easy as showing up and taking them. The defense mechanics are still open.

## Proposed (not accepted)
- **While-you-were-away report (Q58):** on login, the player sees a summary of everything that resolved while they were away. It comes from the lazy timer resolution that already happens on each request.
- **Store Nutrillium as whole grams (Q42):** 0.01 kg = 10 g, so amounts are stored as integers and never suffer floating-point rounding.
- **The derelict's defenses (Q43):** A.R.I.'s own automated security systems, still running after the crew died. Fits the tone: A.R.I. protects its property, not its people.

## Consequences
- Still open in Q41: other causes of death, the age-of-death distribution, offline death, the successor bank, department heads aging.
- Still open in Q56: how the player is warned, what "all favor" means, what happens after game over.
- Still open in Q43: what happened to the ship, and how its defenses work.
- New questions: how Earth's climate reads (Q50a) and where Earth is relative to each galaxy (Q66).
