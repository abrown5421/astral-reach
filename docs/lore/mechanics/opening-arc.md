# Opening Arc

Status: Draft. The skeleton is locked by [0021](../decisions/0021-opening-arc.md); details are still being worked out.

The first chapter of every expedition: waking up, learning the jump drive is broken, and repairing it.

## Sequence (skeleton)

1. **Awakening.** The Commander wakes from cryostasis. The player learns of the exodus *(lore TBD, Q11)* and that the vessel is in an unknown system in an unknown galaxy.
2. **The call from Engineering.** The first real news: **the jump drive is broken.** The vessel is confined to the arrival system.
3. **Diagnosis.** ([0101](../decisions/0101-finishing-the-tickets-and-defaults.md)) Engineering inspects the drive and identifies the damaged parts.
4. **Repair.** Each damaged part requires a different activity: surveying, mining, refining, and so on. Each teaches a piece of lore or a mechanic.
5. **The derelict (optional).** A derelict ship in the arrival system is broadcasting a distress beacon. Salvaging its jump drive is a shortcut through the repair, guarded by significant threat.
6. **The first jump.** ([0101](../decisions/0101-finishing-the-tickets-and-defaults.md)) A short test jump marks the end of the arc.

The founding choice can come up during this arc: if the arrival system has a habitable world, the Commander may found there before the repair ([0020](../decisions/0020-early-founding.md)). See [home world](home-world.md) for what founding does.

## Damaged parts ([0056](../decisions/0056-jump-drive-repair.md), [0088](../decisions/0088-repair-pool.md))

The seed picks **4 damaged parts** from a pool of **7**, with severities that add up to the **same total effort** for every start. The containment chamber and navigation calibration are always damaged.

| Part | What fixing it takes | Departments | Teaches |
|------|----------------------|-------------|---------|
| **Containment chamber** | About 1 kg refined NT-9 (starting NT-9 is faster but costs jumps; fresh NT-9 means refining, by A.R.I.'s crude protocol or a better Process you discover) | Mining and Refining, Engineering | Nutrillium, refining experiments |
| **Navigation calibration** | Orbital scans of every major body | Telemetry, Science | Surveying, star charts |
| **Structural frame** | Steel and aluminum | Mining and Refining, Engineering | The raw → refined → component chain |
| **Power coupling** | Copper and silicon components plus an Engineering project | Engineering | Recipes, timers |
| **Coolant Loop** | Water ice harvested and refined into coolant (ammonia makes a faster blend); survey triangulation finds a better deposit | Mining and Refining, Engineering | Volatiles, in-system travel |
| **Radiation Shielding** | A new shield around the drive bay: choose lead, water ice or sintered regolith, then the crews' pace and rotations (A.R.I. Standard Shifts are slow and injury-free; injuries only, never deaths) | Engineering, Medical, Admin | Crew risk, injuries, speed versus safety |
| **Drive Control Core** | Corrupted firmware: the A.R.I. Standard Restore (long), or a hand rebuild through the hacking puzzle (fast); the derelict's core can supply a copy | Communications, Science | A.R.I. systems, the hacking puzzle |

- The two always-damaged parts plus **2 of the other 5**, picked by the seed.
- Repairs run mostly **in parallel**, with a few dependencies when both parts are damaged: frame before power coupling; Coolant Loop before the containment chamber is filled; navigation calibration before the Drive Control Core is verified.
- Every arrival system holds reachable **water ice**; regolith is always available for shielding.
- **Every damaged part must be fixed before the first jump.**
- Each repaired part unlocks a **story beat** (A.R.I. logs, ship records).
- There's always **somewhere to go:** at least one system within 15 ly, and the starting region's habitable candidate is within range.

## The derelict ([0057](../decisions/0057-the-arrival-derelict.md))

- **Always present** in the arrival system, sending what looks like a distress beacon.
- **Whose ship:** another **A.R.I. exodus ship** that arrived years or decades earlier. The crew is dead.
- **What happened:** a seeded cause (mutiny, NT-7 failure, outbreak, or Feral boarding). Every time, A.R.I.'s security **locked the ship down to secure its Nutrillium**, at the expense of the crew and passengers.
- **The reveal:** the beacon is really A.R.I.'s **asset-recovery beacon**, calling for its Nutrillium and hardware, not for help. It's the first crack in A.R.I.'s image.
- **Defenses:** outer (turrets, drones) and internal (bulkheads, security drones), plus **hacking and puzzles**. Under [combat](combat.md): outer defenses are a space engagement, inner security is a boarding ground battle, and hacking is the optional puzzle path ([0059](../decisions/0059-combat.md)).
- **Ways in:** from brute force to careful preparation: scan it, attempt an A.R.I. handshake, cut power to a section, or go straight in. Preparation lowers risk, never to zero.
- **Risks:** hull damage (never destruction), injuries, rare deaths, and an outbreak if the cause was disease. Failed attempts retreat; progress sticks.
- **Reward:** 1–2 replacement parts, materials, Medpacs, A.R.I. Credits, and the recovered log that tells its story. Threat and reward are equal for every start.
- **Timing:** prep about 1–2 h per task, outer defenses about 2–4 h, boarding about 4–8 h.

### The choice

Every derelict holds **survivors in failing cryo pods**. The player decides whether to **save or abandon** them, and on the way out whether to **leave the ship** (others can rediscover it) or **self-destruct it** to cover their tracks.

| Survivors | Ship | Reads as |
|-----------|------|----------|
| Save | Leave | Good |
| Save | Destroy | Neutral |
| Abandon | Leave | Cold |
| Abandon | Destroy | Bad |

It's the first step in the Commander's decision arc. No combination is strictly best ([0058](../decisions/0058-derelict-choice-consequences.md)):

- **Saving survivors** costs rescue time plus food (wake them) or NT-7 (keep them asleep). It earns favor with your own people and adds people.
- **Leaving the ship** leaves evidence you stripped an A.R.I. asset; A.R.I. may find out and lower its favor. **Destroying it** hides that.
- **The pods don't fail on a clock**, so the choice is never made for you while you're offline.

Numbers are open (Q89).

## Staged repair ([0056](../decisions/0056-jump-drive-repair.md))

| Stage | Max jump | Reached by |
|-------|----------|------------|
| 1 (first repair) | 15 ly | The opening arc |
| 2 | 50 ly | Engineering level + milestone + materials |
| 3 | 250 ly | Same, with rarer materials |
| 4 | 1,000 ly | Same, with invented materials |

## Length

About **3–5 real days** for a typical player; about **2** with the derelict shortcut.
