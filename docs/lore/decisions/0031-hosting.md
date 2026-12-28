# 0031 — Hosting: Render and MongoDB Atlas

Status: Accepted, amended by [0117](0117-api-serves-the-web-app.md) (the API service serves the web app; no static site)
Date: 2026-12-11
Area: Technical
Completes: [0006](0006-tech-stack.md) (hosting provider was deferred)

## Context
The developer usually runs projects on Render: a paid web service (to avoid cold starts) for the Node/Express API, with the React frontend connected to it, and MongoDB Atlas for the database. Question: does that still work with living NPC factions ([0030](0030-living-npc-factions.md))?

## Decision
- **API:** Node.js + Express as a **Render web service** on a paid instance (no cold starts).
- **Frontend:** React + Redux as a **Render static site** (served from a CDN), calling the API.
- **Database:** **MongoDB Atlas.**
- **No extra backend services at launch.** The stateless, lazy architecture needs no workers, queues, or cron jobs.

## Why it works
- Option C only computes when a request arrives: catching a galaxy up to "now" means resolving timers and the reactions of factions in contact, bounded by 25 Commanders. A small instance handles this.
- A stateless API can scale out to more instances later without code changes.
- One galaxy is one unit of data, which keeps queries and conflict handling simple.

## Rough costs *(from knowledge at time of writing; check current pricing before committing)*

| Stage | Render | Atlas | ≈ Monthly |
|-------|--------|-------|-----------|
| Development | Local, or free tiers | Free tier (M0) or local MongoDB | $0 |
| Launch (small player base) | Starter web service (~$7) + static site (free) | Free tier (M0) | ~$7 |
| Growth | Standard instance (~$25) or several Starters | Flex or dedicated tier (~$10–60) | ~$35–85 |

## Consequences
- **Concurrent writes to a galaxy need protection.** Two requests can try to advance the same galaxy at once. Writes use **optimistic concurrency** (a version number on the galaxy, retry on conflict) or MongoDB transactions. Added to CLAUDE.md.
- **Backups:** the free Atlas tier has limited or no automated backups (verify). A persistent game can't lose data, so either move to a tier with backups before real players arrive, or run scheduled exports.
- **Storage:** only changes are stored ([0004](0004-seeded-generation.md)), so storage grows with players and chat history, not galaxy size. Chat retention (Q19/[0012](0012-commander-communication.md)) is the main lever.
- **Gap: push notifications.** Lazy resolution can't *tell* an offline player that something happened ("survey complete," "you're under attack"). Notifications would need something that runs on a schedule, such as a Render cron job: a small, cheap exception to the no-background-jobs rule, needing its own decision (Q58).
