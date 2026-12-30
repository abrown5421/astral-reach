# AR-0118 — Favor core

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E12 Favor and factions |
| Status | Done |
| Size | M |
| Depends on | [AR-0092](AR-0092-commander-and-starting-state.md), [AR-0010](AR-0010-timer-engine.md) |
| Canon | [0029](../../lore/decisions/0029-favor-system.md), [0033](../../lore/decisions/0033-favor-holders-and-internal-factions.md), [0099](../../lore/decisions/0099-favor-numbers.md) (F4, F5), [0062](../../lore/decisions/0062-no-win-audit-floors.md), [factions and favor](../../lore/mechanics/factions-and-favor.md) |
| Branch | `feat-ar-0118-favor-core` |
| PR | [#174](https://github.com/abrown5421/astral-reach/pull/174) |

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
10. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [x] Tier boundaries match 0029.
- [x] No single event drops an internal faction or the total by more than one tier.
- [x] Every change carries a source and a reason.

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

Built with: The favor module (`packages/sim/src/favor/`):

- **Records:** per Commander per holder, `{kind, value, setAt}`, in the galaxy state's new `favor` field (schema v12; the 11 → 12 migration gives each Commander the starting favor, set when they joined). Holder kinds: internal faction, A.R.I., Enclave, NPC faction. A holder ID can never name a Commander (0033 59g).
- **Tiers:** `favorTier` exactly as 0029's table. The tiers moved here from milestones, which re-export them.
- **One change API:** `applyFavorChanges` (one event, several holders) and `changeFavor` (one holder), each with a source (deliberate or ambient), a reason code and the time. Every change goes into the Commander's favor log (the latest 50) with the change asked for, the change made and the value after.
- **One-tier cap:** an internal faction drops at most to the bottom of the next tier down. If the factions' losses would take the combined total further, they are scaled down together until it stops at the bottom of the next tier down. A.R.I., Enclaves and gains are not capped.
- **Combined favor:** the influence-weighted average of the internal factions. Until AR-0121 adds population shares, influence is role clout alone (Crew 20, Loyalists 10).
- **Starting favor** (starting part `favor`): A.R.I. 75, the Crew 60, the A.R.I. Loyalists 60.
- **Events:** `favor-tier-changed` and `combined-favor-tier-changed`, with feed text and 0122's `diplomacy-favor-up` and `diplomacy-favor-down` cues.
- **View part `favor`:** each holder's value, tier and time set, the combined favor and the log, for the viewing Commander only.
- **Tuning:** `favor.startingFavor` and `favor.roleClout`, settled by 0099.
- **Dev action** `change-dev-favor` (local and test only), with a Postman request.

Walk: the local API migrated the 14-Commander dev galaxy to v12 (A.R.I. 75, the Crew and the Loyalists 60, combined 60). A −40 change to the Crew stopped at 42.86, the bottom of Neutral; it was logged as asked −40, made −17.14, with both tier events. The Postman Dev actions folder passed.
