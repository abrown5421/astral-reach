# 0029 — The favor system

Status: Accepted, amended by [0033](0033-favor-holders-and-internal-factions.md) (your people's favor is the combined favor of internal factions); completed by [0082](0082-collapse-and-retirement.md) (collapse warnings, recovery, what becomes of the civilization) and [0099](0099-favor-numbers.md) (fading, ripples, numbers)
Date: 2026-12-11
Area: Design
Builds on: [0027](0027-ari-presence-and-defection.md), [0028](0028-factions-and-unified-favor.md)
Amends: [0011](0011-home-world-and-hold-strength.md) (adds the one exception to "losing never ends a player's game")

## Context
Open question Q54: how favor works.

## Decision

### 1. Measurement
Favor is a number from **0 to 100** per faction, shown as one of seven tiers:

| Tier | Lower bound | Upper bound | Range |
|------|-------------|-------------|-------|
| **Hated** | 0.00 | 14.29 | [0, 14.29) |
| **Hostile** | 14.29 | 28.57 | [14.29, 28.57) |
| **Unfriendly** | 28.57 | 42.86 | [28.57, 42.86) |
| **Neutral** | 42.86 | 57.14 | [42.86, 57.14) |
| **Friendly** | 57.14 | 71.43 | [57.14, 71.43) |
| **Allied** | 71.43 | 85.71 | [71.43, 85.71) |
| **Loved** | 85.71 | 100.00 | [85.71, 100] |

Each range includes its lower bound and excludes its upper bound, except Loved, which includes 100.

### 2. What changes favor
- **Direct actions:** trading, treaties, fulfilling or refusing requests, war, A.R.I. orders.
- **Ripple effect:** gaining favor with faction A raises it a little with A's friends and lowers it with A's enemies.

### 3. What favor does
- **Higher tiers** unlock better trade prices, treaties, technology exchange, safe passage, and faction-specific missions.
- **Lower tiers** bring embargoes, refused contact, and eventually raids or war.

### 4. Your own people
- **Favor with your own people is by far the most important.**
- Low favor brings **unrest and lower output**. At the extreme, low favor and morale bring **unrest, mutiny, and rebellion**.
- At the extreme, parts of the civilization **break away as their own faction**. The breakaway spreads **inward toward the home world** until there are rebels on the home world itself, and the civilization begins to break down badly.
- **Losing all favor with your own people ends the game.** The player has to start over. This is the **first dead-end path** in the game, and the one exception to "losing never ends a player's game."

### 5. Factions' opinions of each other
- **Random at generation**, and they **shift over time.**
- How they shift depends on Q21 (do factions act on their own?), which is not locked.

### 6. Favor fades
- Favor doesn't last forever. It works on **"what have you done for me lately?"**

## Consequences
- **CLAUDE.md design rule 8 now names its exception:** losses to outside forces (war, neglect) never end the game; total loss of your own people's favor does.
- The life model's civilization/faction split supports breakaway factions, and covers A.R.I. loyalists inside a civilization that defected.
- **Proposed:** favor fades **toward Neutral**, not toward zero, so a long absence can't by itself cause game over. Collapse requires active misrule.
- **Proposed:** like defection, collapse must be clearly signaled well before the point of no return.
- Open details in Q56 and Q57.
