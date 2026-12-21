# AR-0226 — Supply routes

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E22 Logistics |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0225](AR-0225-probes-and-route-puzzle.md), [AR-0223](AR-0223-haulers.md) |
| Canon | [0068](../lore/decisions/0068-logistics.md) |
| Branch | `feat-ar-0226-supply-routes` |
| PR | |

## Context

From milestone 6, repeating supply routes run by Logistics.

## Requirements

1. Repeating routes on saved Routes; exposure and raid odds; escorts; Anchor stabilizer lowers risk.
2. Offline safety: routes run, losses capped.
3. Numbers are provisional entries in the tuning module tagged **Q97** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Routes repeat and deliver.
- [ ] Offline losses are capped.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
