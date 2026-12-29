# AR-0401 — Discord rate-limit diagnostics

| Field | Value |
|-------|-------|
| Type | fix |
| Epic | E03 Accounts and auth |
| Status | Done |
| Size | S |
| Depends on | [AR-0032](AR-0032-discord-sign-in.md) |
| Canon | [0052](../../lore/decisions/0052-authentication-and-accounts.md), [0053](../../lore/decisions/0053-in-house-auth-and-age-limit.md) |
| Branch | `fix-ar-0401-discord-rate-limit-diagnostics` |
| PR | [#141](https://github.com/abrown5421/astral-reach/pull/141) |

## Context

On Render, Discord sign-in failed with "That sign-in didn't work" and the log `Discord refused the code (HTTP 429).` The same request from a home machine works. Render's outbound IP addresses are shared per region, and Discord's Cloudflare temporarily blocks addresses that send too many bad requests, so the block is likely on the address, not on this app. The log keeps only the status, so it can't tell an ordinary short rate limit (Discord's JSON with `retry_after`) from a Cloudflare block on the address (an HTML page, error 1015).

## Requirements

1. When Discord answers 429, log what kind it is, with no secrets: `rate-limit` (Discord's JSON: `retry_after`, `global`, the `X-RateLimit-Scope` header) or `cloudflare-block` (an HTML page; the Cloudflare error code when it shows one), plus the `Retry-After` header and `CF-Ray`.
2. Other refusals log Discord's OAuth `error` code (for example `invalid_grant`), never the description or anything sent.
3. A `rate-limit` with a wait of 2 seconds or less is retried once after that wait (a 429 means Discord didn't use the code). A Cloudflare block or a longer wait isn't retried.
4. A 429 that isn't resolved sends the player to `/sign-in?error=busy`, and the page says the provider is busy and to try again in a minute, instead of the generic message.
5. Requests to Discord send an identifying `User-Agent`, not the runtime's default.

## Acceptance criteria

- [x] A 429 is logged as `rate-limit` or `cloudflare-block` with its wait and ray ID.
- [x] A short rate limit is retried once; a block or a long wait isn't.
- [x] The player sees the "busy" message for an unresolved 429.

## Test plan

**Automated:**
- API tests with recorded Discord answers: a JSON 429 with a short wait then success; a JSON 429 with a long wait; a Cloudflare HTML 429; an `invalid_grant` refusal logs its code; nothing secret logged.
- Web test for the `busy` notice.

**Manual:**
- On Render, try Discord sign-in and read the `oauth-identity-refused` log line.

## Out of scope

- Routing Discord requests through a static-IP proxy or Render's dedicated IPs (paid; the developer's call).
- Google's 429 handling.

## Notes

If the log shows `cloudflare-block`, the fix is an outbound address of our own (a static-IP proxy such as QuotaGuard, or Render's dedicated IPs), not code.

Built with: Discord's 429s are now logged by kind, and a short rate limit is retried once.
- **Code:** `auth/discord.ts`. `OAuthFailure` gains a `busy` reason and log `details`; the callback's `oauth-identity-refused` warning spreads them in.
- **`kind: rate-limit`:** Discord's own JSON answer. The log has `retryAfterSeconds`, `rateLimitScope` and `global`, and a wait of 2 seconds or less is retried once. A 429 means Discord didn't use the code, so the retry is safe.
- **`kind: cloudflare-block`:** a non-JSON page, Cloudflare refusing the server's outbound address. It's logged with `cloudflareError` (1015 when shown), `retryAfter` and `cfRay`, and isn't retried.
- **Other refusals** log `discordError`, Discord's OAuth error code (for example `invalid_grant`), never its description or body.
- **The player sees** `error=busy`: "That sign-in service is busy right now. Wait a minute, then try again."
- **User-Agent:** requests to Discord send `AstralReach (https://github.com/abrown5421/astral-reach, 1.0)`. Real Discord answered it normally.
