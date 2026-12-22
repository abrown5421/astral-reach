# 0107 — Development database on Atlas

Status: Accepted
Date: 2026-12-22
Area: Technical
Builds on: [0031](0031-hosting.md) (hosting: MongoDB Atlas, with M0 or local MongoDB for development), [0051](0051-dev-workflow-and-testing.md)

## Context
[0031](0031-hosting.md) allowed either a free Atlas cluster or a local MongoDB for development. The developer would rather not run a database locally (installed or in Docker), and production will live on Atlas anyway. AR-0013 is the first ticket that connects to MongoDB, so the choice had to be made there.

## Decision
- **One Atlas project, `astral-reach`, with its own free M0 cluster**, kept apart from any other projects' clusters, users and network rules. It runs as a replica set, so transactions and the galaxy-version checks of architecture rule 11 work on it.
- **One database per `APP_ENV` on that cluster:** `astral-reach-local`, `astral-reach-test`, `astral-reach-staging`, `astral-reach-production` (AR-0015 sets the name). Tests never share a database with local play, and production starts empty, so nothing has to be cleaned out before a deploy.
- **Local development and local API test runs use the Atlas cluster**, through `MONGODB_URI` in the git-ignored `.env` (`.env.example` lists the settings). Test runs use uniquely named test databases and drop them afterward (AR-0016).
- **CI uses a MongoDB service container** on GitHub's runners, so no Atlas credentials go into GitHub and the cluster isn't opened to every address.
- **Credentials:** during development one Atlas user is used locally. Before the first deploy, a production user limited to the production database is created and set only in Render's environment.
- **Network access:** the developer's address is on the Atlas allowlist. Render's access is settled when the API is first deployed.

## Alternatives considered
- **Local MongoDB (installed or Docker):** fastest and works offline, but it's one more thing to run on the developer's machine, and it differs from where production runs.
- **One shared database cleaned before deploy:** simpler at first, but automated tests would wipe whatever the developer is walking, and a cleanup step can be forgotten or hit the wrong data.
- **CI against Atlas:** would need a cluster password in GitHub secrets and a wide-open allowlist.

## Consequences
- Development needs a network connection; local API tests are a little slower than against a local database.
- The free tier's limits (512 MB, shared resources) are ample for development and will be revisited if the game launches.
- AR-0015's manual check and AR-0016's local-run requirement now point at Atlas.
