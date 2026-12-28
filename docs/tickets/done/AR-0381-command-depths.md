# AR-0381 — Command depths

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Done |
| Size | M |
| Depends on | [AR-0378](AR-0378-cold-steel-ui-parts.md), [AR-0056](AR-0056-hud-frame.md), [AR-0057](AR-0057-interface-stages-and-panels.md) |
| Canon | [0045](../../lore/decisions/0045-ship-to-civilization.md), [0092](../../lore/decisions/0092-web-client-conventions.md); the command depths decision this ticket records |
| Branch | `feat-ar-0381-command-depths` |
| PR | [#92](https://github.com/abrown5421/astral-reach/pull/92) |

## Context

Competing games overwhelm players with a crowded interface right after sign-in. The developer chose to let players open complexity as they need it: each screen sits at one of three Command Depths. Interface stages (0045) decide what exists over the game; command depths decide how much one screen shows.

## Requirements

1. A decision record and a glossary entry for **Command Depth**: **Overview** (broad, spacious: each area with a headline and anything needing attention), **Focus** (one subject: its queue, options and readouts), **Detail** (one task, dense, all its controls and data). The player goes one level deeper at a time and a trail leads back up.
2. Anything urgent (warnings, A.R.I. Orders, anything time-critical) always surfaces at the Overview, so no warning is only visible deeper down (0061).
3. The HUD frame supports the three depths in its routes and shows the trail; the galaxy's landing page is the Overview, panels open at Focus, and panels can open Detail views.
4. Each depth has its own spacing and type scale (tokens), so screens get denser as the player drills down.
5. The existing panels (AR-0057) appear at the Overview and keep their keyboard shortcuts.

## Acceptance criteria

- [x] A galaxy opens at the Overview; a panel opens at Focus with a trail back; a Detail view opens from a panel; the back button and the trail both work.
- [x] The interface-stage tests still pass.

## Test plan

**Automated:**
- HUD tests for each depth, the trail and the shortcuts.

**Manual:**
- Headless walk from the Overview to a Detail view and back, with screenshots.

## Out of scope

- The content of later panels (their epics place it at the right depth).

## Notes

Part of the Cold Steel design epic (design round of 2026-12-28).

Built with: Recorded Command Depths in decision 0119 and the glossary. A galaxy now opens at the Overview: a "Needs attention" list gathered from every panel, then one card per panel with its headline and shortcut. A panel's card opens its Focus, and a panel can open Detail views; the Bridge has one, the galaxy record. A trail (Overview › Bridge › Galaxy record) leads back up, and the back button, `0` (Overview) and `1`–`9` all work. Each depth sets its spacing and type through `--depth-*` tokens. Until real urgent items exist, pending dev timers stand in for them in the attention list.
