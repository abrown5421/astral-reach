# 0082 — Collapse, recovery, and what becomes of a civilization

Status: Accepted
Date: 2026-12-18
Area: Design + Lore
Resolves: Q56
Completes: [0029](0029-favor-system.md) (how collapse is warned, what "all favor lost" means, what happens after)
Related: [0007](0007-galaxy-capacity.md), [0008](0008-monetization-principles.md), [0009](0009-galaxy-lifecycle-and-encounters.md), [0030](0030-living-npc-factions.md), [0033](0033-favor-holders-and-internal-factions.md), [0035](0035-ai-characterization.md), [0036](0036-quick-resolutions-batch-1.md), [0049](0049-nt7-clock-and-offline-safeguard.md), [0052](0052-authentication-and-accounts.md), [0061](0061-no-unwinnable-states.md), [0062](0062-no-win-audit-floors.md), [0079](0079-internal-factions.md), [0080](0080-the-line-of-defection.md), [0081](0081-commander-style.md)

## Context
Losing your own people's favor is the only way to lose ([0029](0029-favor-system.md)). Canon already set the stages (unrest, mutiny, breakaway from the outside in, breakdown, game over), a warning of at least ~2 real days, the one-tier-per-event limit ([0062](0062-no-win-audit-floors.md)), and that absence alone can't cause collapse ([0049](0049-nt7-clock-and-offline-safeguard.md)). Q56 asked how the warning is shown, what "all favor lost" means exactly, what becomes of the civilization, and where the player restarts. Galaxies close to newcomers once enrollment ends ([0009](0009-galaxy-lifecycle-and-encounters.md)).

## Decision

### The warning (56a)
The stages follow your people's combined favor ([0079](0079-internal-factions.md)), each with its own warning:
- **Unfriendly: Unrest.** Output drops; the faction panel shows who is angry and why.
- **Hostile: Rebellion.** Outer holdings rebel, farthest first, under a clear "your people are turning" warning.
- **Hated: Collapse Crisis.** About **3 real days** (canon's floor is 2). Rebels appear on the home world. A **Final Warning** marks the last day.
- **Offline safeguard:** a Crisis can't end the game until the Commander has seen the Final Warning and at least 1 more real day has passed, like a Censure ([0080](0080-the-line-of-defection.md)).

### What "all favor lost" means (56b)
- **Game over happens when a Collapse Crisis expires with combined favor still Hated.**
- Climbing back to Hostile closes the Crisis.
- This defines [0029](0029-favor-system.md)'s "losing all favor" in play; the rule itself is unchanged.

### Ways out (56c)
The Crisis lists recovery actions, and at least one is always affordable (design rule 11):
- **Concessions:** grant autonomy to holdings or factions. Costs control and output, not materials; raises favor.
- **Amnesty:** pardon rebels. Costs Guard favor, raises the rest.
- **Relief:** hand out food, materials or currency, if available.
- **Abdication:** the last resort, always available. The Commander steps down and the player picks a successor early ([0081](0081-commander-style.md) applies). Combined favor resets to Unfriendly; holdings already lost stay lost. It ends the Crisis.

### Breakaways (56d)
- Holdings that rebel before the end form a **Breakaway**: a living NPC civilization ([0030](0030-living-npc-factions.md)), named by the seed and described by AI ([0035](0035-ai-characterization.md)). Its favor toward the Commander starts Hostile.
- After recovery, a Breakaway can be won back by treaty (**Reintegration**) or by conquest; it then follows the conquered-peoples rules ([0079](0079-internal-factions.md)).

### After game over: the Successor State (56e)
- The rebel factions seize the home world and what's left. The civilization becomes a **Successor State**: a living NPC civilization, renamed by the seed and written by AI. Its history is violent: a rebellion took power and rebranded the civilization.
- Other Commanders keep it as a neighbor; treaties with it lapse and must be renegotiated.
- The galaxy's history records the fall, with the Commander's Epithet.

### Restarting (56f)
- The player starts a new Commander in a **newly enrolling galaxy**. If the old galaxy is still enrolling, they may rejoin it in a fresh starting region.
- **Nothing that gives an advantage carries over** (design rule 6; fair starts).
- The account keeps a **Chronicle** of each past civilization: its history, Epithets, and what became of it.

### Retire Command (56g)
- A player can end a civilization voluntarily with **Retire Command**, after confirmation. It doesn't count as a loss.
- The civilization becomes an **Heir State**, a living NPC civilization, but its fate isn't fixed to rebellion. **The seed decides who inherits from the civilization's state at retirement**, mainly the internal faction with the most influence and favor, and that heir shapes what the civilization becomes. For example:
  - the Remembrance builds a peaceful civilization;
  - the Guard installs a military regime;
  - the Exchange builds the next trading empire;
  - the Academy, a scholarly state; the Guilds, an industrial power; the Colonists, a settled republic; Frontier, a loose confederation;
  - the A.R.I. Loyalists hand it to A.R.I. as a protectorate (if the Commander never defected).
- The heir sets the Heir State's NPC behavior (seeded facts). The writing layer tells the story of the transition; the seed decides whether the name is kept or changed ([0035](0035-ai-characterization.md), rule 12).
- The galaxy's history records a retirement, not a fall. Restarting follows 56f.
- Account deletion still follows [0052](0052-authentication-and-accounts.md).

## Consequences
- Collapse is warned at every stage, can't complete unseen, and always has an affordable way out, so it stays the one intended loss (design rules 8 and 11).
- Fallen and retired civilizations stay in the galaxy as living NPC neighbors, never removed.
- New numbers question **Q108**: Crisis length, the effects of each recovery action, the Abdication reset, how strongly Breakaways start out, Reintegration terms, and the heir weighting for Retire Command.
