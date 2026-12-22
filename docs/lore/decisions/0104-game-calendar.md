# 0104 — The game calendar

Status: Accepted
Date: 2026-12-22
Area: Design + Technical
Builds on: [0013](0013-time-scale.md) (1 real day = 1 game year), [0101](0101-finishing-the-tickets-and-defaults.md) (P1: small gaps get defaults that follow canon)

## Context
AR-0003 needs a game calendar that turns a real timestamp into a game date. [0013](0013-time-scale.md) fixes the ratio but not the calendar's shape: how long months are, where a galaxy's calendar starts, or what a "game month" means as a duration.

## Decision
- **Year:** 365 game days, no leap years. 1 real day = 1 game year exactly.
- **Months:** 12, with the familiar lengths 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31 days. They are numbered 1–12; names, if any, are a UI and lore choice.
- **Days and hours:** 24 game hours per game day. Dates are 1-based (Year 1, month 1, day 1); hours run 0–23.
- **Epoch:** each galaxy's calendar starts at **Year 1, month 1, day 1, hour 0** at the galaxy's real start time. Every Commander in a galaxy shares that calendar ([0005](0005-shared-galaxy-pve.md) rule 1).
- **A game month as a duration** is one twelfth of a year (30.4167 game days, 2 real hours), so "3 game months" is always 6 real hours. Calendar months keep their own lengths for dates.
- Times before the galaxy's start have no game date.

## Alternatives considered
- **Equal 30-day months plus 5 extra days:** tidy arithmetic but an odd calendar for players.
- **A lore calendar with a historic epoch (e.g. years since departure):** canon has no such date yet; it can be layered on in the UI later without changing the sim.

## Consequences
- Lore dates read naturally ("Year 12, month 3").
- Durations and dates use slightly different months; game rules use durations, the calendar is for display and history.
- The calendar is part of the generator version (AR-0006): changing it after launch shifts every displayed date.
