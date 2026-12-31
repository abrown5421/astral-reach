# AR-0240 — Traces and Detection

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E24 Encounters and diplomacy |
| Status | Backlog |
| Size | L |
| Depends on | [AR-0132](done/AR-0132-knowledge-model.md), [AR-0150](done/AR-0150-jumps.md) |
| Canon | [0009](../lore/decisions/0009-galaxy-lifecycle-and-encounters.md), [0086](../lore/decisions/0086-distress-beacons.md), [0087](../lore/decisions/0087-chat-safety.md) |
| Branch | `feat-ar-0240-traces-and-detection` |
| PR | |

## Context

Commanders meet rarely; detection decides who knows whom.

## Requirements

1. Traces left by activity (jumps, holdings, mining) that sensors can pick up within range.
2. Detection: a set of civilizations each Commander has detected; hearing a beacon or receiving a Hail counts.
3. A detection provider used by milestone visibility (AR-0114) and reputation.
4. Numbers are provisional entries in the tuning module tagged **Q115** (AR-0004).
5. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Detection follows range and traces.
- [ ] Undetected civilizations stay hidden in views.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
