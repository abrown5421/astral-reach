# 0101 — Finishing the tickets, and defaults for the remaining gaps

Status: Accepted
Date: 2026-12-21
Area: Process + Design
Amends: [0090](0090-ticket-writing-process.md) (Pass 2 and T4 for E14–E37)
Completes: [0017](0017-travel-and-jump-drive.md) (jump time), [0021](0021-opening-arc.md) (Diagnosis and the first jump), [0023](0023-departments.md) (Communications scope, Engineering and Telemetry), [0027](0027-ari-presence-and-defection.md) (casting out), [0025](0025-story-spine-and-milestones.md) (story beats for now)
Related: [0035](0035-ai-characterization.md), [0083](0083-ai-model-and-spending.md), [0091](0091-no-custom-domain-yet.md), [0098](0098-milestone-numbers-and-the-translocator.md)

## Context
After E13 the developer found the per-epic Q&A tedious: the canon already makes the big calls, and most questions only confirmed sensible defaults. They asked for the remaining calls that truly need them, then for all remaining tickets to be written at once.

## Decision

### P1. Process for E14–E37 (amends 0090)
- No per-epic outline review. The remaining epics are written in one pass, with small gaps filled by defaults that follow canon, recorded here or in later decision records.
- Work stops only for something that contradicts canon or needs a genuinely new design call.
- Pass 4 checks run at the end, as before.

### P2. Developer's calls
- **Story reveals:** E34 builds the story-beat system and A.R.I. logs with placeholder beats. The reveals themselves (where Nutrillium comes from, why it regrows, its effects on minds, whether A.R.I. discovered or rediscovered it) wait for a later lore session.
- **Launch readiness (E37):** tickets cover what a portfolio deploy needs: backups, monitoring, spend alerts, the release process. Terms of Service, the privacy policy and the Code of Conduct move to the Future list until a launch decision ([0091](0091-no-custom-domain-yet.md)).
- **Jump time (developer's change):** a jump takes **1–3 real minutes** in total, scaled by distance. The cost of a jump is NT-9, not waiting. The vessel can't start another action that needs the drive during the jump, and the jump can be cancelled before it fires (no NT-9 spent).

### P3. Defaults
- **Opening arc:** the proposed **Diagnosis** step (Engineering inspects the drive and identifies the damaged parts) and the **first jump** (a short test jump that ends the arc) are accepted.
- **Departments:** Communications also handles first contact, treaties, chat and comms range, and distress beacons. **Telemetry decides where and how** (charts, plotted courses, jump calculations); **Engineering makes it happen** (drives, NT-8 and NT-9, the jump drive). A jump is a joint task.
- **A.R.I. can't cast out a loyal Commander.** Only the Commander ends the relationship, by defecting.
- **Relationships between civilizations:** treaties are chosen from the set list and need both sides to accept; Rivalry forbids attacks; war follows the declaration delay; peace comes by treaty.
- **AI writing:** built in full but **off by default with a $0 spending cap**; the game runs on templates until the developer turns AI on.
- **Tuning (E36):** one ticket per open numbers question.
- **Monetization (Q109):** stays on the Future list with no tickets.

## Alternatives considered
- **Continuing per-epic Q&A:** costly in time and tokens for little change.
- **Jumps of an hour or more:** waiting isn't play (design rule 12); NT-9 is the real cost.

## Consequences
- The board's writing progress moves to a single pass through E37.
- Travel, opening arc, departments, A.R.I. alignment and encounters docs reflect the defaults.
