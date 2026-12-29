# AR-0118 — Favor core

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0092](done/AR-0092-commander-and-starting-state.md), [AR-0010](done/AR-0010-timer-engine.md) |
| Canon | [0029](../lore/decisions/0029-favor-system.md), [0033](../lore/decisions/0033-favor-holders-and-internal-factions.md), [0099](../lore/decisions/0099-favor-numbers.md) (F4, F5), [0062](../lore/decisions/0062-no-win-audit-floors.md), [factions and favor](../lore/mechanics/factions-and-favor.md) |
| Branch | `feat-ar-0118-favor-core` |
| PR | |

## Context

Favor is one system for every holder: A.R.I., Enclaves and NPC factions, and the Commander's internal factions. Other Commanders hold no favor.

## Requirements

1. A favor record per Commander per holder: value 0–100, the time it was set, and the holder kind (internal faction, A.R.I., Enclave civilization, NPC faction).
2. Tier lookup exactly as 0029 (lower bound included, upper excluded, Loved includes 100).
3. One change API: `changeFavor(state, holder, delta, { source: "deliberate" | "ambient", reason, now })` returning events. Every change records a reason in a capped **favor log** the UI can show.
4. **One-tier cap** for internal factions and the combined total: an event lowers them by at most one tier, stopping at the bottom of the next tier down (0099 F5). A change that would drop the combined total further is scaled down across factions.
5. Starting favor for A.R.I. (75) and the starting internal factions (Crew 60, A.R.I. Loyalists 60) in the starting state (AR-0092).
6. Tier-change events (up and down).
7. A view part with each holder's tier and value for the viewing Commander only.
8. No API exists for favor between Commanders.
9. Values go in the tuning module tagged **Q57 (settled, 0099)**: changing them needs a new decision.
10. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Tier boundaries match 0029.
- [ ] No single event drops an internal faction or the total by more than one tier.
- [ ] Every change carries a source and a reason.

## Test plan

**Automated:**
- Sim tests, including boundary values.

**Manual:**
- None; covered by tests.

## Out of scope

- Fading (AR-0119).
- Ripples (AR-0120).

## Notes

Every later system changes favor only through this API.
