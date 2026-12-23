# 0108 — First API deploy: Render free tier and Atlas access

Status: Accepted
Date: 2026-12-23
Area: Technical
Builds on: [0031](0031-hosting.md) (Render and Atlas), [0107](0107-development-database-on-atlas.md) (one Atlas cluster, one database per `APP_ENV`), [0091](0091-no-custom-domain-yet.md)

## Context
AR-0023 deploys the API for the first time. [0107](0107-development-database-on-atlas.md) left two things for this moment: Render's network access to Atlas, and the production database user. The project isn't launched, so it should cost nothing.

## Decision
- **Render free web service, from a blueprint.** `render.yaml` defines `astral-reach-api`: free plan, built from the monorepo with Nx, `/health` as the health check, in Render's `virginia` region next to the Atlas cluster (AWS `us-east-1`). It deploys from `main` only after every GitHub check on the commit passes (`autoDeployTrigger: checksPass`). The free service sleeps after 15 minutes idle and wakes in about a minute; that's accepted before launch, and E37 moves to a paid instance.
- **`APP_ENV=production`** on Render, using the `astral-reach-production` database. Dev tools stay off there. Staging arrives with real players ([releases](../../procedures/releases.md)). Local play and tests never touch that database (each `APP_ENV` has its own, [0107](0107-development-database-on-atlas.md)); whatever pre-launch use leaves in it is dropped before launch, which E37 tracks.
- **Its own database user:** `astral-reach-api`, with only `readWrite` on `astral-reach-production`. The development user is never set on Render.
- **Network access:** Atlas allows Render's outbound IP ranges for the service's region (the dashboard's **Connect → Outbound** list), not `0.0.0.0/0`. Those ranges are shared by every Render service in the region, so they narrow who can reach the cluster without making the password optional: the API's user has a long generated password and only its own database. If Render changes the ranges, the API fails to start (it pings Atlas on boot) and the list is updated. Fixed IPs are a paid Render add-on (Pro plan), out of scope before launch.
- **Secrets only in the Render dashboard:** `MONGODB_URI` and `WEB_ORIGIN` are `sync: false` in the blueprint. A CI check (`npm run check:render`) keeps it that way.
- **Client IP:** `TRUST_PROXY_HOPS=1`, checked after the first deploy against the access log's `forwardedEntries` count.

## Alternatives considered
- **Allow `0.0.0.0/0` on Atlas:** simplest, and common for Render's free tier, but anyone on the internet can then try the password against the cluster. Render's ranges limit that to other Render services in one region, at no cost.
- **Dedicated outbound IPs:** a fixed allowlist entry, but needs a paid Render plan.
- **Deploy on every commit (`commit`):** faster, but a red main could ship. `checksPass` keeps main's deploys green.
- **Paid instance now:** no sleep, but costs money before a launch decision ([0091](0091-no-custom-domain-yet.md)).

## Consequences
- The first request after a quiet spell waits about a minute while the service wakes.
- The free plan's 750 instance hours a month cover one always-reachable service.
- Atlas's allowlist must follow Render's outbound ranges for the chosen region; the region can't change once the service exists.
