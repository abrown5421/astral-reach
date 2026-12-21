# 0099 — Favor numbers and fading

Status: Accepted
Date: 2026-12-21
Area: Design
Resolves: Q57
Completes: [0029](0029-favor-system.md) (fading, ripples, starting favor), [0079](0079-internal-factions.md) (influence, trouble, integration, underground, purge)
Related: [0027](0027-ari-presence-and-defection.md), [0033](0033-favor-holders-and-internal-factions.md), [0034](0034-opinions-of-commanders.md), [0049](0049-nt7-clock-and-offline-safeguard.md), [0062](0062-no-win-audit-floors.md), [0063](0063-genetics.md), [0080](0080-the-line-of-defection.md), [0082](0082-collapse-and-retirement.md), [0090](0090-ticket-writing-process.md)

## Context
[0029](0029-favor-system.md) set the favor scale and tiers and left the numbers to Q57: starting favor, ripple strength, fading (proposed toward Neutral) and the floor that keeps absence short of collapse. [0079](0079-internal-factions.md) added internal-faction numbers to Q57. [0090](0090-ticket-writing-process.md) settles Q57 during E12. Planning also found four design gaps.

## Decision

### F1. Rest points
Favor fades toward each holder's **rest point**:
- your internal factions and Enclaves: **Neutral (50)**;
- **A.R.I. before defection: Friendly (60)**, so a loyal Commander who goes quiet drifts to Friendly, not toward a Reprimand;
- **A.R.I. after defection: no fading**; it stays at Hated, since defection is permanent ([0080](0080-the-line-of-defection.md)).

Fading alone never takes your people below Neutral, so it can't cause Unrest. **Prosperity** holds favor above the rest point. Some events (a purge) lower a faction's rest point for a time.

### F2. Fading is computed in closed form
Favor is stored as a value plus the time it was set, and fading toward the rest point is computed exactly for any later time. It is never stepped like a timer, so lazy catch-up gives the same result over any gap ([0002](0002-time-model.md)).

### F3. Ripples go one hop
A change with holder A ripples to holders that have an opinion of A, and stops there (no chains). Ripples reach holders that have met the Commander. **Atrocities also reach every holder in the same sector**, because news of them spreads.

### F4. Ambient and deliberate changes
Every favor change is tagged by source: **deliberate** (from a command the Commander issued) or **ambient** (from timers, needs, events or standing orders). The offline floor applies only to ambient losses.

### F5. Numbers

| Item | Value |
|---|---|
| **Starting favor** | Crew 60. A.R.I. Loyalists 60. Colonists 55 when they appear. Other internal factions 50 when they appear. Each conquered people 20. A.R.I. 75. An Enclave at first contact: 50, adjusted by up to ±15 for archetype temperament and its view of A.R.I. against the Commander's stance, kept within 25–65 |
| **Fading** | Toward the rest point; the distance halves every **7 game years** (7 real days) |
| **Ripple strength** | 25% of the change, times the receiving holder's opinion of A (−1 enemy to +1 friend). Through a Commander ([0034](0034-opinions-of-commanders.md)): 12.5% |
| **One-tier cap** | Per event, any internal faction or the combined total drops at most one tier; the value stops at the bottom of the next tier down. A purge is no exception ([0062](0062-no-win-audit-floors.md)) |
| **Offline floor** | Ambient losses can't take **combined** favor below 28.57 (the bottom of Unfriendly) or any **single faction** below 14.29 (the bottom of Hostile), until the Commander has been back for **12 real hours**. Absence can bring Unrest, never Rebellion or a Collapse Crisis ([0049](0049-nt7-clock-and-offline-safeguard.md)) |
| **Prosperity** | +1 favor per game year with every internal faction while needs are met at 80% or more |
| **Influence** | 60% population share + 40% role clout. Clout points: Crew 20, Guard 15; Academy, Guilds, Exchange, A.R.I. Loyalists and Remembrance 10 each; Frontier 5, Colonists 5, conquered peoples 0 |
| **Trouble by faction tier** | Unfriendly: a 10% effect in the faction's area (output, research, defense, prices or growth). Hostile: 25%. Hated: 40%, plus the faction's severe event (mutiny risk, strikes, desertion, uprising) |
| **Integration** | A conquered people merges into the regular factions after **30 game years** at Friendly or better |
| **Underground** | Shrinks by 3% of its share per game year; won over after **14 game years** at Friendly or better |
| **Purge** | Every faction drops one tier (capped). The Remembrance's rest point drops by 15 and the Colonists' by 10 for 90 game years. The Guard gains 3 |
| **Atrocity** | The victim goes to Hated; every holder who learns of it loses 20 |

- Collapse numbers stay in **Q108** with provisional values (the Collapse Crisis is about 3 real days, and game over never comes sooner than 1 real day after the Final Warning, [0082](0082-collapse-and-retirement.md)).
- These values go in the tuning module as settled; changing them takes a new decision.

## Alternatives considered
- **Everything fades toward Neutral, A.R.I. included:** a quiet loyal Commander would slide toward Reprimand thresholds for doing nothing.
- **Stepped fading on timers:** results would depend on how often the galaxy is advanced.
- **Chained ripples:** hard to predict or explain, and could swing many holders at once.
- **One offline floor for everything, deliberate choices included:** a player could misrule and log off to dodge the consequences.

## Consequences
- Q57 is resolved.
- New terms: Rest Point, Ambient Change, Deliberate Change, Offline Favor Floor.
