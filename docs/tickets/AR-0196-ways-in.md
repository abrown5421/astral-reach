# AR-0196 — Ways in

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E19 The derelict |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0195](AR-0195-derelict-state-and-defenses.md), [AR-0102](done/AR-0102-task-framework.md) |
| Canon | [0057](../lore/decisions/0057-the-arrival-derelict.md) |
| Branch | `feat-ar-0196-ways-in` |
| PR | |

## Context

Many ways in, each with its own department and risk.

## Requirements

1. Scan (Telemetry or Science) reveals layout and risk; A.R.I. handshake (Communications); cut power to a section (Engineering); go straight in (Tactical).
2. Risks: hull damage, injuries, rare deaths, outbreak if the cause was disease.
3. Numbers are provisional entries in the tuning module tagged **Q89** (AR-0004).
4. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Each approach changes risk as specified.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
