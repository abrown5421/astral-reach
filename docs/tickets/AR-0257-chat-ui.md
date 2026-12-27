# AR-0257 — Chat UI

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E25 Chat and safety |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0250](AR-0250-chat-messaging.md), [AR-0251](AR-0251-hails.md), [AR-0252](AR-0252-player-controls.md), [AR-0253](AR-0253-filters.md), [AR-0254](AR-0254-reports-and-auto-mute.md), [AR-0056](done/AR-0056-hud-frame.md) |
| Canon | [0087](../lore/decisions/0087-chat-safety.md) |
| Branch | `feat-ar-0257-chat-ui` |
| PR | |

## Context

Chat lives in the HUD.

## Requirements

1. Conversations, channels, hails, controls, report flow.
2. Admin Moderation Queue screens.
3. Glossary terms exactly; accessibility baseline ([0092](../lore/decisions/0092-web-client-conventions.md)).

## Acceptance criteria

- [ ] Chat works from the UI.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: two accounts hail, chat, block, report.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
