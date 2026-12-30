# AR-0116 — Milestone panel

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E11 Milestones |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0113](done/AR-0113-unlock-registry.md), [AR-0114](done/AR-0114-milestone-visibility.md), [AR-0115](done/AR-0115-milestone-events-and-text.md), [AR-0056](done/AR-0056-hud-frame.md) |
| Canon | [0066](../lore/decisions/0066-milestones.md), [0098](../lore/decisions/0098-milestone-numbers-and-the-translocator.md), [0092](../lore/decisions/0092-web-client-conventions.md) |
| Branch | `feat-ar-0116-milestone-panel` |
| PR | |

## Context

Players need to see where they stand and what comes next.

## Requirements

1. A milestone panel: current milestone and stage; for the next one, the core requirement and each path with progress per criterion and a mark when 2 of 3 are met; what it unlocks.
2. A ladder view of all 21 with awarded dates; unearned future milestones show names and unlocks.
3. The milestone event modal: shows the first queued event, closing it opens the next.
4. Glossary terms exactly; accessibility baseline (0092).

## Acceptance criteria

- [ ] Progress matches the sim's criteria.
- [ ] Queued events show one at a time.

## Test plan

**Automated:**
- Component tests.

**Manual:**
- Browser walk: load `milestone-ladder`, close three queued events in order, check progress.

## Out of scope

- Per-system progress screens.

## Notes

Show the 2-of-3 rule plainly; players should see any two paths will do.
