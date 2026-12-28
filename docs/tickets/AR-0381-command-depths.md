# AR-0381 — Command depths

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E05 Web client shell |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0378](done/AR-0378-cold-steel-ui-parts.md), [AR-0056](done/AR-0056-hud-frame.md), [AR-0057](done/AR-0057-interface-stages-and-panels.md) |
| Canon | [0045](../lore/decisions/0045-ship-to-civilization.md), [0092](../lore/decisions/0092-web-client-conventions.md); the command depths decision this ticket records |
| Branch | `feat-ar-0381-command-depths` |
| PR | — |

## Context

Competing games overwhelm players with a crowded interface right after sign-in. The developer chose to let players open complexity as they need it: each screen sits at one of three Command Depths. Interface stages (0045) decide what exists over the game; command depths decide how much one screen shows.

## Requirements

1. A decision record and a glossary entry for **Command Depth**: **Overview** (broad, spacious: each area with a headline and anything needing attention), **Focus** (one subject: its queue, options and readouts), **Detail** (one task, dense, all its controls and data). The player goes one level deeper at a time and a trail leads back up.
2. Anything urgent (warnings, A.R.I. Orders, anything time-critical) always surfaces at the Overview, so no warning is only visible deeper down (0061).
3. The HUD frame supports the three depths in its routes and shows the trail; the galaxy's landing page is the Overview, panels open at Focus, and panels can open Detail views.
4. Each depth has its own spacing and type scale (tokens), so screens get denser as the player drills down.
5. The existing panels (AR-0057) appear at the Overview and keep their keyboard shortcuts.

## Acceptance criteria

- [ ] A galaxy opens at the Overview; a panel opens at Focus with a trail back; a Detail view opens from a panel; the back button and the trail both work.
- [ ] The interface-stage tests still pass.

## Test plan

**Automated:**
- HUD tests for each depth, the trail and the shortcuts.

**Manual:**
- Headless walk from the Overview to a Detail view and back, with screenshots.

## Out of scope

- The content of later panels (their epics place it at the right depth).

## Notes

Part of the Cold Steel design epic (design round of 2026-12-28).
