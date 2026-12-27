# AR-0368 — Trust proxy hops for Render

| Field | Value |
|-------|-------|
| Type | fix |
| Epic | E02 API and persistence |
| Status | Done |
| Size | S |
| Depends on | [AR-0023](AR-0023-api-deploy.md) |
| Canon | [0108](../../lore/decisions/0108-first-api-deploy.md), [0114](../../lore/decisions/0114-trust-proxy-hops-on-render.md), [0031](../../lore/decisions/0031-hosting.md) |
| Branch | `fix-ar-0368-trust-proxy-hops-for-render` |
| PR | [#49](https://github.com/abrown5421/astral-reach/pull/49) |

## Context

AR-0023 left a check for after the first deploy: compare `TRUST_PROXY_HOPS` with the access log's `forwardedEntries` count on Render. The developer measured it on 2026-12-24: every public request carries **3** `X-Forwarded-For` entries, from a desktop connection and from mobile data alike. Render's own health checks carry none.

The blueprint sets `TRUST_PROXY_HOPS` to `'1'`, so the API takes a Render proxy's address as the client. Every player then shares one rate-limit key (the sign-in limit locks everyone out together). The developer set 3 in the dashboard; a blueprint sync would put 1 back.

## Requirements

1. `render.yaml`: `TRUST_PROXY_HOPS` is `'3'`, and its comment states the measured count and how it was measured.
2. The API README ("Deploying") gives the measured count and how to recheck it (search the logs for `forwardedEntries` on a public request).
3. The settings default for staging and production stays 1 unless the decision says otherwise; the blueprint is where Render's count lives.
4. A new decision record notes the measurement and the value (0108 is accepted and isn't edited).

## Acceptance criteria

- [x] `render.yaml` sets `TRUST_PROXY_HOPS` to `'3'`, and `npm run check:render` passes.
- [x] The README and the decision record give the measured count and how to recheck it.

## Test plan

**Automated:**
- `npm run check:render`.

**Manual:**
- None: the developer already set 3 in the dashboard and measured the count.

## Out of scope

- Custom domains and any proxy in front of Render (E37).

## Notes

Too low a count lets all clients share one rate-limit key; too high lets a client pick its own address with a forged `X-Forwarded-For` header. If Render's routing changes, the count must be measured again.

Built with: decision [0114](../../lore/decisions/0114-trust-proxy-hops-on-render.md). The README's Render setup now also lists `ACCESS_TOKEN_SIGNING_KEY` among the values entered when the blueprint is applied, and warns that a `sync: false` variable added later must be set by hand (the missing signing key had stopped every deploy since AR-0025).
