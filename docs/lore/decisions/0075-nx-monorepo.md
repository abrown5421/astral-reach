# 0075 — Nx monorepo

Status: Accepted
Date: 2026-12-16
Area: Technical
Amends: [0006](0006-tech-stack.md) (repository tooling)
Related: [0051](0051-dev-workflow-and-testing.md), [0076](0076-version-control-and-ticketing.md)

## Context
[0006](0006-tech-stack.md) set a monorepo on plain npm workspaces. The developer wants an **Nx** monorepo, with the web client, the API and the simulation in one workspace, as part of showing a professional development setup.

There is no separate "game server": the stateless API is the server, and it runs the pure `sim` package on each request ([0006](0006-tech-stack.md)).

## Decision

### Workspace
**Nx on top of npm workspaces.** The projects stay as 0006 set them:

```
apps/web        React + Vite client
apps/api        Express API (the server)
packages/sim    pure, deterministic game rules and Zod schemas
docs/           lore (canon), tickets, procedures
.githooks/      local git hooks (0076)
.github/        CI workflows and templates (0076)
tools/          repo scripts (convention checks, etc.)
```

### Nx usage
- **Targets:** every project has `lint`, `typecheck`, `test` and, where it applies, `build`. Playwright end-to-end tests are their own target.
- **Affected runs:** CI runs `nx affected` against main, so only what a PR touches is checked.
- **Local cache only. No Nx Cloud:** keeps costs at zero. The workspace is set so it never prompts to connect to the cloud.
- **Module boundaries enforced by lint:** projects are tagged, and the Nx boundaries lint rule enforces architecture rule 1:
  - `packages/sim` depends on nothing in the workspace (and only on Zod outside it);
  - `apps/api` and `apps/web` may import `packages/sim`;
  - apps never import each other.
- **Plugins:** Nx core plus official plugins as needed (Vite, ESLint, Playwright, JS/TypeScript). The exact set is chosen when the workspace is scaffolded.

Nx and its plugins are approved as **dev dependencies**. Everything else in 0006 (TypeScript strict, Zod, Vitest, ESLint, Prettier, pinned Node LTS, no Mongoose, in-house RNG) is unchanged.

## Alternatives considered
- **Plain npm workspaces (0006 as written):** works, but has no task graph, caching or affected runs, and no enforced boundaries.
- **Turborepo:** similar caching, but no built-in module boundary enforcement.
- **Nx Cloud remote cache:** faster CI, but adds a service and possible cost; not needed at this size.

## Consequences
- The initial commit includes the Nx scaffold ([0076](0076-version-control-and-ticketing.md)).
- CLAUDE.md's tech stack table names Nx; build and run commands are added once the workspace exists.
- The sim's purity is checked by lint as well as by review.
