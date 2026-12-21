# AR-0304 — False Beacons

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E31 Distress beacons |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0303](AR-0303-beacon-detection-and-predators.md) |
| Canon | [0086](../lore/decisions/0086-distress-beacons.md) |
| Branch | `feat-ar-0304-false-beacons` |
| PR | |

## Context

A Commander can send a False Beacon, at heavy cost once traced.

## Requirements

1. Tracing odds; costs; Beacon Distrust.
2. Numbers are provisional entries in the tuning module tagged **Q112** (AR-0004).
3. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Tracing applies.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
