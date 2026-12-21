# 0034 — Opinions of Commanders

Status: Accepted
Date: 2026-12-11
Area: Design
Amends: [0033](0033-favor-holders-and-internal-factions.md) (59g)

## Context
0033 said dealing with another Commander never affects favor, "even if your people would dislike that Commander." The developer clarified that your people shouldn't have opinions of other Commanders at all, and asked what happens when you help a Commander that an allied Enclave hates.

## Decision

### Part 1 (accepted): only NPCs and A.R.I. have opinions of Commanders
- **Your own people (your internal factions) can't like or dislike other Commanders.** Real people are too unpredictable for that.
- **Enclaves and A.R.I. can.** Each Commander holds their own favor with every Enclave and with A.R.I.; that favor *is* the Enclave's opinion of that Commander.

### Part 2 (accepted, Q64): helping a Commander ripples through Enclave opinions
- **64a.** When you help or harm another Commander, the **ripple effect** ([0029](0029-favor-system.md)) applies through Enclaves' opinions of that Commander:
  - Helping Commander B raises your favor with Enclaves that like B and lowers it with Enclaves that dislike B.
  - Harming B does the reverse (e.g. war on B pleases B's enemies).
- **64b. Only actions you choose count** (signing a treaty, accepting a trade, joining a war, sending aid). Actions another Commander takes toward you never shift your favor, so a hated Commander can't damage your standing by "helping" you.
- **64c. You can see it coming:** before acting, you can see (at tier level) how Enclaves you know regard that Commander.
- **64d. It's weaker** than ripples between Enclaves (roughly half strength; exact value with the other favor numbers, Q57).

## Consequences
- Still no favor *between* Commanders; Commander relationships run through relationship states only.
- Player relationships gain NPC-side consequences without making any human's behavior part of the rules.
