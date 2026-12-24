# 0114 — Trust proxy hops on Render: 3

Status: Accepted
Date: 2026-12-24
Area: Technical
Builds on: [0108](0108-first-api-deploy.md) (first API deploy; client IP checked after it)

## Context
[0108](0108-first-api-deploy.md) set `TRUST_PROXY_HOPS=1` on Render and left it to be checked after the first deploy, against the access log's `forwardedEntries` count. Rate limits key on the client IP, so the count must match the proxies in front of the API.

## Decision
- **Measured on 2026-12-24:** every public request to the Render service carries **3** `X-Forwarded-For` entries, from a desktop connection and from mobile data alike. Render's own health checks reach the API directly and carry none.
- **`TRUST_PROXY_HOPS=3` on Render**, set in `render.yaml`. The settings default stays 1 in staging and production and 0 elsewhere; each host's count lives in its deploy config.
- **Recheck** after any change in front of the API (a custom domain, a CDN, Render's routing): search the logs for `forwardedEntries` on a public request, from mobile data as well as a home or work connection (a VPN or proxy adds an entry of its own).

## Alternatives considered
- **Keep 1:** the API would take a Render proxy's address as the client, so every player would share one rate-limit key, and one player's failed sign-ins would lock everyone out.
- **Raise the settings default to 3:** ties the code to one host's routing; the blueprint is where Render's count belongs.
- **Read the client IP from a host-specific header:** relies on an undocumented header; Express's `trust proxy` count already covers this.

## Consequences
- Rate limits on Render key on each player's real IP.
- A client still can't pick its own IP: entries before the trusted three are ignored.
- The count must be measured again if anything is added in front of the service.
