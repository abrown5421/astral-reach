# 0039 — Currency and trade value

Status: Accepted, amended by [0071](0071-missions-and-contracts.md), [0077](0077-trade.md)
Date: 2026-12-11
Area: Design
Resolves: Q68; partly Q28 (follow-ups Q73, Q78)
Related: [0029](0029-favor-system.md), [0038](0038-resources-and-materials.md)

## Context
Commanders need a way to trade with many alien cultures. The developer wants currencies to make the galaxy feel like a real interstellar setting with varied cultures, without making currency special in itself.

## Decision

### Who issues currency (68a)
- **Each Enclave has its own currency.**
- **A.R.I. has its own currency: A.R.I. Credits.**
- **Currency isn't required.** Trades can be material for material, currency for material, or a mix, with currency making up the difference.

### How it's earned (68b)
- **Trade**, and **missions**: tasks done on behalf of an Enclave, which can reward favor, materials, currency, or a mix. (Missions are new; details in Q73.)

### What it's for (68c)
- **Nothing beyond trade.** Currency is a medium of exchange that adds culture and texture. Every material and every currency simply has a **value to each trade partner**; the player looks for the trades most favorable to themselves.

### Value and prices (68d, 68a)
- **Prices are set per Enclave**, by its traits and its favor with the trading Commander: an Enclave that dislikes you gives you worse prices.
- **A currency is worth more to an Enclave that likes its issuer, and less to one that dislikes it.** If the Flobonans hate the Ki'ami Dominion, Ki'ami credits are worth little to them.
- **A.R.I. Credits follow the same rule**, through each Enclave's opinion of A.R.I.: an Enclave that hates A.R.I. values its credits less than one that loves it.
- **Currency arbitrage is allowed.** Buying a currency cheap where it's disliked and spending it where it's liked works, but only if the profit outpaces the Nutrillium spent traveling between Enclaves.

## Consequences
- Exchange rates come from favor and opinions that already exist; nothing new is stored for them.
- The A.R.I. choice gains a trade side: A.R.I. Credits are strong with Enclaves that like A.R.I. and weak with those that don't.
- Open: trade between Commanders, and whether Commanders issue currency (Q78); missions (Q73).
- Details live in [resources](../mechanics/resources.md#currency-and-trade).
