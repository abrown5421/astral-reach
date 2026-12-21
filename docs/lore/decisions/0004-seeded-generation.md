# 0004 — Seeded, on-demand procedural generation with stored changes

Status: Accepted
Date: 2026-12-09
Area: Technical

## Context
Open question Q6. Galaxies are far too large to generate and store in full.

## Decision
- Each galaxy has a **seed**. All content is generated **deterministically** from it: sectors, systems, stars, and bodies.
- Generation is **hierarchical and on demand**. Each level gets its own seed from its parent plus a stable identifier (galaxy seed → sector seed → system seed → body seed). Any system can then be generated on its own, without generating its neighbors first.
- **Only changes are stored**: what the player discovered, built, used up, or altered, plus game state that can't be generated (crew, timers, decisions). Loading a system means generating its base content and applying the stored changes on top.

## Alternatives considered
- **Generate everything up front and store it:** large saves, slow startup, and a cap on galaxy size.
- **Generate without a seed (stored as created):** saves grow with exploration, and the galaxy can't be regenerated or shared.

## Consequences
- **Determinism is a hard rule.** Generation uses a seeded random number generator only (never `Math.random()`). The same seed must give the same output on every device and in every version.
- **Changing a generator alters existing galaxies.** Generator changes must either keep old output identical or be versioned (the save records which generator version it was created with).
- Generators need regression tests that pin known seeds to known outputs.
- Seeds can be shared ("play galaxy #A7F3…"), and storage stays small in shared galaxies ([0005](0005-shared-galaxy-pve.md)).
