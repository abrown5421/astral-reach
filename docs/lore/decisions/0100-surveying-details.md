# 0100 — Surveying details

Status: Accepted
Date: 2026-12-21
Area: Design + Technical
Completes: [0054](0054-exploring-a-system.md) (knowledge, finding small bodies, estimates, naming, the star chart), [0078](0078-puzzle-layers.md) (98a: how a scan guess is checked; how Signature Profiles are earned; artifacts)
Related: [0004](0004-seeded-generation.md), [0035](0035-ai-characterization.md), [0066](0066-milestones.md), [0067](0067-hands-on-play.md), [0073](0073-regrowth.md), [0098](0098-milestone-numbers-and-the-translocator.md)

## Context
[0054](0054-exploring-a-system.md) set three survey levels, private and tradeable survey data, naming and survey capability. [0078](0078-puzzle-layers.md) 98a added the scan-point puzzle, Survey Charts and Signature Profiles. Planning E13 found gaps: how knowledge is stored, how small bodies are found, how estimates are computed, how a scan guess is checked, how profiles are earned, and what artifacts are in general.

## Decision

### S1. Each Commander's knowledge
- The sim keeps each Commander's **knowledge**: bodies found, the highest survey level done on each, and the survey capability at the time. **Estimate ranges are recomputed from the seed**, never stored (architecture rule 6).
- Known on arrival: the star and the large planets ([0054](0054-exploring-a-system.md) 8a).
- **Commander views include only generated facts that Commander knows**; nothing else leaves the API.

### S2. The System Sweep
A **System Sweep** is a Telemetry task (about 1 hour) that reveals all moons and belts in the system. Small bodies are found with odds that rise with Telemetry's level; repeat sweeps find more, in a seeded order, so results are deterministic.

### S3. Estimates
Each estimate's range width comes from **survey level × survey capability**. Capability tiers rise with milestones (through the unlock registry) and with Science's level. Re-surveying with better capability narrows the range. The range always contains the true value, and its placement around it is seeded per Commander and body.

### S4. The Core Sample
- The scan puzzle ends with a **Core Sample**: it spends one scan point at a chosen plot. On the vein's core, it reveals the **exact amount** and marks the **best plot** for an extractor; otherwise it reports "vein edge" or "off vein".
- Noise on each scan reading is seeded per scan, so repeating a spot gives a fresh reading that can be averaged.
- Hidden seams ([0073](0073-regrowth.md)), small rare deposits and anomalies appear only as signals in the puzzle.
- The budget always suffices: a well-placed set of scans can locate the core of every deposit the puzzle covers.

### S5. Signature Profiles
The first Core Sample hit for material M on world type W earns a **Signature Profile** for (M, W), which lowers scan noise for M on W. Later hits improve it, up to a cap.

### S6. Artifacts and Survey Charts
- An **Artifact** is saved, tradeable knowledge: Survey Charts, Signature Profiles, and later Processes, Routes, Genome Designs, Ship Designs and others. Artifacts have an owner, **copy on transfer** (knowledge isn't lost by sharing), and survive succession. Trading them comes with trade (E28).
- A **Survey Chart** carries what its owner knows about a body. Receiving one gives the better of the receiver's knowledge and the chart's.

### S7. Naming
The first Commander to complete **any** survey of a body may name it. Names pass the name filter and are public; bodies with native names can't be renamed; the designation always shows alongside.

### S8. The local star chart
From milestone 2, the local star chart shows stars within jump range with their type and distance. A system's large planets become known on arrival or from a traded chart.

### S9. Survey finds
Seeded finds (anomalies, salvage, signs of the derelict, Ferals attacking a landing party, injury and disease exposure on ground surveys) are events with hooks into crew survival, combat and the derelict.

### S10. Numbers
Sweep time, small-body detection odds, range widths and capability tiers join **Q105** (puzzle numbers).

## Alternatives considered
- **Storing estimates:** duplicates generated content and breaks when capability improves.
- **Small bodies visible on arrival:** removes a reason to scan and an early Telemetry task.
- **Submitting a center guess for a pass/fail check:** less hands-on; a Core Sample costs a scan and reads like fieldwork.
- **Artifacts moving rather than copying:** knowledge isn't lost by sharing it.

## Consequences
- New terms: Knowledge, System Sweep, Core Sample, Artifact.
- Q105 gains surveying numbers.
