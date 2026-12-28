# AR-0389 — Succession Mark

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E38 Insignia |
| Status | Backlog |
| Size | M |
| Depends on | AR-0387, [AR-0234](AR-0234-succession-flow.md) |
| Canon | [0120](../lore/decisions/0120-account-menu-and-insignia.md), [0015](../lore/decisions/0015-succession-of-command.md) |
| Branch | `feat-ar-0389-succession-mark` |
| PR | — |

## Context

The Succession Mark (0120) is an optional layer that shows the player's line of Commanders in one galaxy: one element per past Commander.

## Requirements

1. The account keeps a count of past Commanders for each of the player's Commander lines, updated in the same request as a succession (AR-0234) and recomputable from the galaxy.
2. The builder adds a Succession Mark picker: on or off, the style (stars on a banner, leaves on a branch, notches on the rim) and which Commander line it follows.
3. The renderer draws one element per past Commander, up to 12; beyond that, the last element carries the count.
4. If the galaxy ends or the player leaves it, the mark keeps its last count.

## Acceptance criteria

- [ ] After a succession in a scenario, the Insignia gains an element; a line with 15 past Commanders shows 11 elements and a count.

## Test plan

**Automated:**
- Sim/API tests for the count (including recomputing it); render tests for 0, 1, 12 and 15 elements in each style.

**Manual:**
- Scenario walk: trigger a succession, see the mark change in the account menu.

## Out of scope

- Showing other players' marks (AR-0390).

## Notes

The count is one number per line; drawing it costs no more than any other layer.
