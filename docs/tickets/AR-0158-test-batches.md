# AR-0158 — Test batches

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E15 Mining, refining and materials |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0157](done/AR-0157-refining-landscape.md), [AR-0146](done/AR-0146-nutrillium-stock-and-containment.md) |
| Canon | [0060](../lore/decisions/0060-refining.md), [0067](../lore/decisions/0067-hands-on-play.md) |
| Branch | `feat-ar-0158-test-batches` |
| PR | |

## Context

Refining is experimentation: test batches return a spectrum readout that shapes the next try.

## Requirements

1. A test batch task (2–5 kg ore, 20–40 min) with chosen settings returns a **spectrum readout** (each behavior's share).
2. Department level sharpens the readout with hints; a Science "analyze" task narrows the search.
3. Incident odds at wild settings and on NT-9 runs, lowered by level (injuries or lost ore, never catastrophic).
4. Byproducts go to containment or are vented.
5. Numbers are provisional entries in the tuning module tagged **Q91** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Readouts match the landscape.
- [ ] Hints improve with level.
- [ ] Incidents stay non-catastrophic.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
