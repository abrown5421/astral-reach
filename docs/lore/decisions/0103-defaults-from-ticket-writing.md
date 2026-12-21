# 0103 — Defaults chosen while writing E14–E37

Status: Accepted
Date: 2026-12-21
Area: Design + Technical
Builds on: [0101](0101-finishing-the-tickets-and-defaults.md) (P1: small gaps get defaults that follow canon)
Related: [0012](0012-commander-communication.md), [0031](0031-hosting.md), [0059](0059-combat.md), [0066](0066-milestones.md), [0068](0068-logistics.md), [0083](0083-ai-model-and-spending.md), [0087](0087-chat-safety.md), [0088](0088-repair-pool.md), [0102](0102-the-nutrillium-ladder.md)

## Context
Writing E14–E37 in one pass ([0101](0101-finishing-the-tickets-and-defaults.md)) surfaced a few small gaps. Each got a default that follows canon; they're recorded here so the developer can review them in one place.

## Decision
- **H1. The hacking puzzle's form** ([0059](0059-combat.md) 88p, [0088](0088-repair-pool.md)): each instance is a seeded network of system nodes. The player probes nodes to learn their type (firewall, relay, trap, target) and submits an access path; the server checks it. No time limit; probes cost a little time; department level sharpens probe readouts. Used by the Drive Control Core, derelicts, ruins and A.R.I. sites, never PVP.
- **H2. Route risk and Anchor:** the NT-6 stabilizer boost ([0102](0102-the-nutrillium-ladder.md)) lowers the risk in a Route's projection ([0068](0068-logistics.md) 71c). A.R.I. Standard Navigation has no risk.
- **H3. Comms range by milestone:** nearby systems at milestone 5, the sector at 9, the galaxy at 17, from the ladder in [0066](0066-milestones.md).
- **H4. Chat retention without background jobs:** expired messages and reports are purged lazily, when touched and by an admin action, since the API runs no scheduled jobs ([0031](0031-hosting.md), [0087](0087-chat-safety.md)).
- **H5. AI text off by default:** the overall cap starts at $0 until the developer enables AI; then the caps in [0083](0083-ai-model-and-spending.md) apply.
- **H6. Tuning tickets:** each E36 ticket playtests one numbers question, updates the tuning module and records the settled values in a decision record that resolves the question.

## Alternatives considered
- **Leaving these open:** they would block the tickets that depend on them for no design gain.

## Consequences
- The tickets cite these defaults; changing one later takes a new decision.
