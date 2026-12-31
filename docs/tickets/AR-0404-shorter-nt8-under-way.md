# AR-0404 — Shorter NT-8 time to get under way

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E14 Travel and Nutrillium |
| Status | Backlog |
| Size | S |
| Depends on | [AR-0148](done/AR-0148-in-system-travel.md) |
| Canon | [travel.md](../lore/mechanics/travel.md), [0017](../lore/decisions/0017-travel-and-jump-drive.md), Q97 |
| Branch | `feat-ar-0404-shorter-nt8-under-way` |
| PR | (added when opened) |

## Context

AR-0148 set an NT-8 trip at 1 game hour to get under way plus 11 game minutes per AU (canon's ~75% light speed). Across about 44,000 generated trips the median is 2.8 AU, so most trips show as 1.5–2.5 game hours. The developer finds that too long and wants most trips to take 0.5–1.5 hours, while keeping canon's speed.

## Requirements

1. The provisional Q97 value for getting under way drops from 1 game hour to 15 game minutes. The speed stays at 11 game minutes per AU (~75% light speed, travel.md).
2. Courses already under way keep the end time they were given.

## Acceptance criteria

- [ ] A 2.8 AU NT-8 trip takes about 46 game minutes; an 8.7 AU trip about 1 h 50 min.
- [ ] The Conventional Thrusters and the NT-8 table don't change.

## Test plan

**Automated:**
- A travel test pins the NT-8 time for a known distance.

**Manual:**
- Postman Travel folder; the Travel section shows the shorter NT-8 time.

## Out of scope

- NT-8 speed itself (canon, travel.md) and the thrusters (0062 92c).

## Notes

Far outer bodies (the slowest tenth of trips, 26 AU and more) still take 5 hours or more; NT-8 is limited by cost, not time (travel.md).
