# 0022 — Recovering from stranding

Status: Accepted, amended by [0062](0062-no-win-audit-floors.md), completed by [0086](0086-distress-beacons.md) (beacon range, rescue prices, detection, false beacons, stranded ships)
Date: 2026-12-10
Area: Design
Builds on: [0017](0017-travel-and-jump-drive.md) (stranding is possible but never permanent)

## Context
Open question Q39. Reckless use of Nutrillium can strand a Commander (0017), but there must always be a costly way back. Stranding matters most **before founding**, when the expedition vessel is the whole civilization. After founding, a stranded fleet is a setback, not the end.

## Decision
A stranded Commander has two ways out:

1. **Residual ore (guaranteed, slow).** Every system contains at least a small amount of **residual Nutrillium ore**: slow and inefficient to mine and refine, but always there. A stranded crew can always produce enough NT-9 for one short jump (0.5 kg, 1–5 light years). It takes **real days**. The cost is time.
2. **Distress beacon (faster, costly).** The Commander broadcasts a distress beacon. Any NPC civilization within range may answer with Nutrillium, **for a steep price**: resources, debt, favor, or a future obligation. Another Commander within range may hear it too, and decide whether to rescue, charge, or ignore.

## Alternatives considered
- **A slow crawl between stars on NT-8, with the crew in NT-7 cryostasis:** fits the lore but takes weeks of real time and breaks "NT-8 is in-system only." Kept as possible flavor, not a mechanic.
- **Emergency resupply from A.R.I.:** depends on whether the expedition can contact home (Q11).

## Consequences
- **Requirement on the generator:** every system contains residual ore. This is the guarantee behind CLAUDE.md design rule 9.
- The player first meets a distress beacon in the opening arc (the derelict's, [0021](0021-opening-arc.md)) and learns what it means before ever needing to send one.
- A beacon heard by another Commander is one more source of rare player encounters.
- "Residual ore" was named to avoid confusion with **trace**, which already means evidence of another civilization.
- Details are decided by [0086](0086-distress-beacons.md) (originally Q44).
