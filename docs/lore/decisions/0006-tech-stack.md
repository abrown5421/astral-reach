# 0006 — Tech stack: TypeScript end to end

Status: Accepted, completed by [0031](0031-hosting.md) (hosting: Render + MongoDB Atlas), amended by [0075](0075-nx-monorepo.md) (Nx monorepo)
Date: 2026-12-09
Area: Technical
Refines: [0005](0005-shared-galaxy-pve.md) (infrastructure)

## Context
Open question Q12. The developer knows TypeScript, React, Redux, RTK Query, Node.js, Express, MongoDB, and Zod, and wants JavaScript/TypeScript end to end. Earlier decisions require a browser 2D client ([0001](0001-browser-2d-client.md)), lazily resolved timers ([0002](0002-time-model.md)), seeded generation ([0004](0004-seeded-generation.md)), and a server that holds the true state and costs nothing until players arrive ([0005](0005-shared-galaxy-pve.md)).

## Decision

**Language:** TypeScript everywhere, `strict` mode on.

**Repository:** a monorepo using npm workspaces:

| Workspace | Purpose | Key tech |
|-----------|---------|----------|
| `packages/sim` | The simulation: game rules, procedural generation, timer resolution, command handling, and the Zod schemas for commands and state. Pure and deterministic. | TypeScript, Zod |
| `apps/web` | Browser client: maps, HUD, modules. | React, Vite, Redux Toolkit, RTK Query; SVG or Canvas 2D for maps |
| `apps/api` | Holds the true game state. Accepts commands, runs `sim` up to the current server time, saves the result. | Node.js, Express, MongoDB (official driver) |

**Validation:** Zod schemas in `packages/sim` are the single definition of every command and stored document. TypeScript types come from them (`z.infer`). The client and the API validate with the same schemas.

**Database access:** the official MongoDB driver plus Zod, **not Mongoose**. Mongoose would duplicate the Zod schemas, and the two would drift apart.

**Seeded randomness:** a small random number generator written in-house inside `packages/sim`, with a fixed algorithm. No third-party RNG library, so a dependency update can never change generated galaxies.

**Testing:** Vitest. **Lint and format:** ESLint + Prettier.

**Runtime:** the current Node.js LTS version, pinned in the repo.

### The API is stateless (this refines 0005)
0005 said "serverless." The real requirement is that **the API is stateless**:
- no game state kept in memory between requests;
- no background loops, intervals, or scheduled jobs (timers resolve lazily on request);
- no sticky sessions; any instance can serve any request.

A stateless Express app can run on a small, cheap instance or be adapted to serverless hosting. **The hosting provider is chosen at launch, not now.** The database is MongoDB Atlas; its free tier is the launch target (check current limits when choosing).

### One request path
All game actions follow one path, both in development and in production:

```
web (RTK Query mutation) → api (Zod-validate) → load galaxy state → sim.advanceTo(serverNow)
  → sim.apply(command) → save changes → return updated view
```

There's no separate browser-only mode that runs the simulation in the client. Keeping one path avoids maintaining two. In development, the API and MongoDB run locally.

## Alternatives considered
- **Next.js or another full-stack framework:** new to the developer, and it couples the API to the frontend's hosting. Express is known and simple.
- **PostgreSQL:** a strong choice, but unfamiliar to the developer. Document-shaped data (galaxy changes, Commander state) fits MongoDB well, and Atlas supports the multi-document transactions needed to resolve interactions between Commanders.
- **Mongoose:** duplicates Zod (see above).
- **Fully serverless functions from day one:** more unfamiliar tooling for no benefit before launch. The stateless rule keeps that option open.

## Consequences
- `packages/sim` can't import React, Express, MongoDB, browser APIs, Node APIs, or read the clock. Only Zod and its own code are allowed.
- Redux holds UI state and server data cached by RTK Query. It never runs game rules.
- Hosting cost at launch may be a small always-on instance (a few dollars a month) if free hosting turns out to sleep too much. That's still within the "pay once players arrive" principle.
