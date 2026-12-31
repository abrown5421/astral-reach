# AR-0148 — In-system travel

| Field | Value |
|-------|-------|
| Type | feat |
| Epic | E14 Travel and Nutrillium |
| Status | Backlog |
| Size | M |
| Depends on | [AR-0146](done/AR-0146-nutrillium-stock-and-containment.md) |
| Canon | [0017](../lore/decisions/0017-travel-and-jump-drive.md), [0062](../lore/decisions/0062-no-win-audit-floors.md), [0068](../lore/decisions/0068-logistics.md) |
| Branch | `feat-ar-0148-in-system-travel` |
| PR | |

## Context

NT-8 moves the vessel within a system; without it the vessel can still crawl anywhere, slowly.

## Requirements

1. The vessel's location (orbiting a body, or in transit) replaces the location provider used by surveying (AR-0134).
2. A `PlotCourse` command (Telemetry plots, Engineering executes): NT-8 cost from the AU table, short travel time.
3. **Conventional thrusters:** any body is reachable with no NT-8, very slowly (about 1–3 real days across the system) (0062 92c).
4. A Route hook for in-system gravity assists (E22) that can only lower the table cost.
5. Numbers are provisional entries in the tuning module tagged **Q97** (AR-0004).
6. Rules live in `packages/sim` and stay pure ([CLAUDE.md](../../CLAUDE.md) architecture rules 1, 2).

## Acceptance criteria

- [ ] Courses cost NT-8 from the table.
- [ ] Thrusters always work with zero NT-8.
- [ ] Surveys use the real location.

## Test plan

**Automated:**
- Sim tests.

**Manual:**
- None; covered by tests.

## Out of scope

- Anything not listed above.

## Notes

Follow canon terms exactly.
