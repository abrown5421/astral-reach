# 0019 — Commander death and successor choice

Status: Accepted, completed by [0081](0081-commander-style.md) (successor conduct leanings and how a choice moves Conduct) and [0084](0084-succession-details.md) (causes of death, the bank, offline deaths)
Date: 2026-12-10
Area: Design
Amends: [0015](0015-succession-of-command.md) (answers when succession happens and how successors are picked)

## Context
Open question Q35.

## Decision
- **Succession happens when the Commander dies.**
- **Old age:** possible death from age 80; death occurs at a random age between 81 and 150. **150 is the hard cap.**
- **The player picks one of 3 successor candidates**, drawn from a **successor bank**.
- Candidates have their own leanings and a **focus** (war, diplomacy, civic, expansion, trade, …) with **benefits and drawbacks** that affect the civilization immediately or later.

Full rules: [succession](../mechanics/succession.md).

## Consequences
- The "random" death age must use the seeded RNG. Proposed: it's rolled when the Commander takes command, and hidden.
- Successor focus is a big lever for variety: each generation of play can feel different.
- Remaining details are tracked in Q41.
