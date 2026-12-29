// The Express app factory (AR-0013). `createApp(deps)` builds the app from its dependencies and
// starts nothing, so tests can run it with stubs; `main.ts` wires the real ones and listens.
//
// The API is stateless (architecture rule 4): nothing here keeps game state between requests or
// runs background work. Everything a request needs is loaded, used and saved within it.

import express, { type Express, type RequestHandler } from 'express';
import {
  tuning,
  type GalaxyState,
  type SignInProvider,
  type TemplateVersions,
} from '@astral-reach/sim';
import type { JWTVerifyGetKey } from 'jose';
import { authenticate } from './auth/authenticate.js';
import { discordProvider } from './auth/discord.js';
import { googleKeys, googleProvider } from './auth/google.js';
import { signingKeys } from './auth/keys.js';
import {
  createOAuthFlows,
  createPendingSignUps,
  createReauthProofs,
  type OAuthProvider,
} from './auth/oauth.js';
import { createAccessTokens, type AccessTokens } from './auth/tokens.js';
import type { ServerNow } from './clock.js';
import { cors } from './http/cors.js';
import { errorHandler, notFound } from './http/errors.js';
import { requestContextMiddleware } from './http/request-context.js';
import { securityHeaders } from './http/security-headers.js';
import { webAppRoutes } from './http/web-app.js';
import type { Logger } from './logging/logger.js';
import { gameRulesFor, type GameRules } from './game/rules.js';
import { loopbackOnly } from './http/loopback.js';
import { readSystemClock, withClockOffset } from './clock.js';
import type { DevClockStore } from './stores/dev-clock.js';
import type { DevScenarioStore } from './stores/dev-scenarios.js';
import type { ScenarioLibrary } from './dev/scenario-library.js';
import {
  DEFAULT_LIMIT,
  DEV_CHECK_LIMIT,
  DELETE_ACCOUNT_LIMIT,
  INVITE_ATTEMPT_LIMIT,
  JOIN_LIMIT,
  PASSWORD_CHANGE_LIMIT,
  DISPLAY_NAME_CHANGE_LIMIT,
  INSIGNIA_CHANGE_LIMIT,
  REQUEST_RESET_LIMIT,
  RESEND_VERIFICATION_LIMIT,
  SIGN_IN_LIMIT,
  SIGN_UP_LIMIT,
} from './http/limits.js';
import { rateLimit } from './http/rate-limit.js';
import { commandRoutes } from './routes/commands.js';
import { adminRoutes } from './routes/admin.js';
import { authRoutes } from './routes/auth.js';
import { devRoutes } from './routes/dev.js';
import { emailPasswordRoutes } from './routes/email-password.js';
import { passwordResetRoutes } from './routes/password-reset.js';
import { profileRoutes } from './routes/profile.js';
import { socialSignInRoutes } from './routes/social-sign-in.js';
import { accountIdOfCaller, emailVerificationRoutes } from './routes/email-verification.js';
import { expeditionRoutes } from './routes/expeditions.js';
import { inviteRoutes } from './routes/invites.js';
import { viewRoutes } from './routes/views.js';
import { textRoutes } from './routes/texts.js';
import { NO_AI_WRITER, type AiTextWriter } from './text/ai-writer.js';
import { longTextSourcesFor, type LongTextSources } from './text/long-texts.js';
import { createTextService } from './text/text-service.js';
import type { TextStore } from './stores/texts.js';
import type { InviteStore } from './stores/invites.js';
import { healthRoutes } from './routes/health.js';
import type { TypedCollection } from './database/collection.js';
import type { Mailer, OutboxMessage } from './email/mailer.js';
import type { AccountStore } from './stores/accounts.js';
import type { EmailTokenStore } from './stores/email-tokens.js';
import type { RefreshTokenStore } from './stores/refresh-tokens.js';
import type { GalaxyStore } from './stores/galaxies.js';
import type { RateLimitStore } from './stores/rate-limits.js';
import type { Settings } from './settings.js';

/** Resolves if the database answers a ping; rejects otherwise. */
export type DatabasePing = () => Promise<void>;

export interface AppDeps {
  readonly settings: Settings;
  readonly ping: DatabasePing;
  /** The server clock (AR-0014): the only source of "now" for requests. */
  readonly serverNow: ServerNow;
  /** The JSON logger (AR-0018); each request logs through a child bound to its request ID. */
  readonly logger: Logger;
  /** The galaxy store (AR-0017). */
  readonly galaxies: GalaxyStore<GalaxyState>;
  /** Player Accounts (AR-0024): looked up on every authenticated request (AR-0025). */
  readonly accounts: AccountStore;
  /** Refresh tokens (AR-0026): hashed, rotated, revocable. */
  readonly refreshTokens: RefreshTokenStore;
  /** Email verification and reset tokens (AR-0029). */
  readonly emailTokens: EmailTokenStore;
  /** Sends email: the dev outbox in local and test, nothing yet elsewhere (0110). */
  readonly mailer: Mailer;
  /** The dev outbox collection, read by GET /api/dev/outbox (local and test only). */
  readonly devOutbox?: TypedCollection<OutboxMessage>;
  /** The dev clock offset (AR-0040), local and test only. */
  readonly devClock?: DevClockStore;
  /** The scenario files (AR-0043), dev tools only: the repo's `scenarios/` folder. */
  readonly scenarios?: ScenarioLibrary;
  /** Where scenario-loaded galaxies came from (AR-0043), dev tools only. */
  readonly devScenarios?: DevScenarioStore;
  /** Overrides the dev routes' same-machine check (tests); `loopbackOnly()` by default. */
  readonly sameMachine?: RequestHandler;
  /** Rate-limit counters (AR-0022), shared through the database. */
  readonly rateLimits: RateLimitStore;
  /** The registered game rules; defaults to the rules for `settings.appEnv`. */
  readonly rules?: GameRules;
  /** Stored text records (AR-0066): first reads and AI text. */
  readonly texts: TextStore;
  /** Invite codes (AR-0095). */
  readonly invites: InviteStore;
  /** The AI writer hook (AR-0066); runs only with `settings.aiText`. Does nothing by default. */
  readonly aiWriter?: AiTextWriter;
  /** Template versions; the registered ones by default (tests pass their own). */
  readonly templates?: TemplateVersions;
  /** The long text players can open; by default the registered sources for `settings.devTools`. */
  readonly longTexts?: LongTextSources;
  /** `fetch` for provider sign-in (AR-0031); tests pass recorded answers. */
  readonly oauthFetch?: typeof fetch;
  /** A starting region's arrival system (AR-0093); generated by default (tests pass a stand-in). */
  readonly arrivalSystemOf?: (state: GalaxyState, regionIndex: number) => string;
  /** Google's ID-token keys; the published set by default (tests pass a local one). */
  readonly googleKeys?: JWTVerifyGetKey;
  /** Real time, for provider tokens and flows; `Date.now` by default. */
  readonly realNow?: () => number;
}

export function createApp(deps: AppDeps): Express {
  const { settings, ping, logger, galaxies, serverNow, rateLimits, accounts, refreshTokens } = deps;
  const { emailTokens, mailer } = deps;
  const keys = signingKeys(settings.accessTokenSigningKey, settings.accessTokenPreviousKeys);
  const tokens: AccessTokens = createAccessTokens(keys, serverNow);
  const realNow = deps.realNow ?? readSystemClock;
  const oauthFetch = deps.oauthFetch ?? fetch;
  const providers: Partial<Record<SignInProvider, OAuthProvider>> = {};
  if (settings.google !== undefined) {
    providers.google = googleProvider(settings.google, {
      fetch: oauthFetch,
      keys: deps.googleKeys ?? googleKeys(),
      realNow,
    });
  }
  if (settings.discord !== undefined) {
    providers.discord = discordProvider(settings.discord, { fetch: oauthFetch });
  }
  const rules = deps.rules ?? gameRulesFor(settings.devTools);
  const textService = createTextService({
    texts: deps.texts,
    writer: settings.aiText ? (deps.aiWriter ?? NO_AI_WRITER) : NO_AI_WRITER,
    ...(deps.templates === undefined ? {} : { templates: deps.templates }),
  });
  const longTexts = deps.longTexts ?? longTextSourcesFor(settings.devTools);

  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');
  // The client IP (req.ip) comes from X-Forwarded-For only through this many trusted proxies.
  app.set('trust proxy', settings.trustProxyHops);

  // First, so every response (even a refused one) carries a request ID and is logged.
  app.use(requestContextMiddleware(logger));
  // The dev clock (AR-0040): read the stored offset once, for this request only.
  const devClock = settings.devTools ? deps.devClock : undefined;
  if (devClock !== undefined) {
    app.use(async (_req, _res, next) => {
      const offset = await devClock.read();
      withClockOffset(offset, next);
    });
  }
  app.use(securityHeaders(settings.appEnv));
  app.use(cors(settings.webOrigin));
  app.use(express.json({ limit: tuning.engine.maxRequestBodyBytes.value }));

  app.use(healthRoutes(ping));
  const limiter = { store: rateLimits, serverNow };
  const reauthProofs = createReauthProofs(keys, serverNow);
  const requireAccount = authenticate({ devTools: settings.devTools, tokens, accounts });
  const session = { tokens, refreshTokens, serverNow, termsVersion: settings.termsVersion };
  app.use('/api/galaxies', rateLimit(DEFAULT_LIMIT, limiter), requireAccount);
  app.use('/api/auth', rateLimit(DEFAULT_LIMIT, limiter));
  app.use('/api/me', rateLimit(DEFAULT_LIMIT, limiter));
  app.use('/api/admin', rateLimit(DEFAULT_LIMIT, limiter));
  app.use('/api/expeditions', rateLimit(DEFAULT_LIMIT, limiter));
  const closing = { accounts, refreshTokens, emailTokens, galaxies, rules, serverNow };
  app.use(adminRoutes({ ...closing, requireAccount }));
  app.use(
    profileRoutes({
      ...closing,
      ...session,
      requireAccount,
      reauthProofs,
      passwordChangeLimit: rateLimit(PASSWORD_CHANGE_LIMIT, {
        ...limiter,
        accountOf: accountIdOfCaller,
      }),
      nameChangeLimit: rateLimit(DISPLAY_NAME_CHANGE_LIMIT, {
        ...limiter,
        accountOf: accountIdOfCaller,
      }),
      insigniaChangeLimit: rateLimit(INSIGNIA_CHANGE_LIMIT, {
        ...limiter,
        accountOf: accountIdOfCaller,
      }),
      deleteLimit: rateLimit(DELETE_ACCOUNT_LIMIT, { ...limiter, accountOf: accountIdOfCaller }),
    }),
  );
  app.use(authRoutes({ ...session, accounts, requireAccount }));
  app.use(
    socialSignInRoutes({
      ...session,
      accounts,
      providers,
      pending: createPendingSignUps(keys, serverNow),
      flows: createOAuthFlows(keys, realNow),
      reauthProofs,
      requireAccount,
      webOrigin: settings.webOrigin,
      realNow,
      callbackLimit: rateLimit(SIGN_IN_LIMIT, limiter),
      completeLimit: rateLimit(SIGN_UP_LIMIT, limiter),
    }),
  );
  const email = { accounts, emailTokens, mailer, serverNow, webOrigin: settings.webOrigin };
  app.use(
    emailVerificationRoutes({
      ...email,
      requireAccount,
      resendLimit: rateLimit(RESEND_VERIFICATION_LIMIT, {
        ...limiter,
        accountOf: accountIdOfCaller,
      }),
    }),
  );
  app.use(
    passwordResetRoutes({
      ...email,
      refreshTokens,
      requestLimit: rateLimit(REQUEST_RESET_LIMIT, limiter),
    }),
  );
  app.use(
    emailPasswordRoutes({
      ...session,
      ...email,
      signUpLimit: rateLimit(SIGN_UP_LIMIT, limiter),
      signInLimit: rateLimit(SIGN_IN_LIMIT, limiter),
    }),
  );
  app.use(
    expeditionRoutes({
      galaxies,
      accounts,
      rules,
      serverNow,
      termsVersion: settings.termsVersion,
      textService,
      requireAccount,
      invites: deps.invites,
      joinLimit: rateLimit(JOIN_LIMIT, { ...limiter, accountOf: accountIdOfCaller }),
      inviteAttemptLimit: rateLimit(INVITE_ATTEMPT_LIMIT, limiter),
      ...(deps.arrivalSystemOf === undefined ? {} : { arrivalSystemOf: deps.arrivalSystemOf }),
    }),
  );
  app.use(inviteRoutes({ galaxies, invites: deps.invites, serverNow }));
  app.use(commandRoutes({ galaxies, rules, serverNow, textService }));
  app.use(viewRoutes({ galaxies, rules, serverNow, textService }));
  app.use(textRoutes({ galaxies, accounts, rules, serverNow, textService, longTexts }));
  if (settings.devTools) {
    app.use(
      '/api/dev',
      devRoutes({
        ...session,
        checkLimit: rateLimit(DEV_CHECK_LIMIT, limiter),
        requireAccount,
        sameMachine: deps.sameMachine ?? loopbackOnly(),
        accounts,
        galaxies,
        rules,
        textService,
        texts: deps.texts,
        devOutbox: deps.devOutbox,
        devClock,
        scenarios: deps.scenarios,
        devScenarios: deps.devScenarios,
      }),
    );
  }

  // Last before the 404: the built web app, when this API serves it (AR-0376).
  if (settings.webAppDir !== undefined) app.use(webAppRoutes(settings.webAppDir));

  app.use(notFound);
  app.use(errorHandler(settings.appEnv));
  return app;
}
