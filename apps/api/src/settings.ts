// API settings (AR-0013): read from environment variables and validated with Zod at startup.
// Invalid or missing settings stop the process with a message that names each bad setting but
// never prints a value, since some (MONGODB_URI) hold secrets.

import { TermsVersionSchema } from '@astral-reach/sim';
import { z } from 'zod';
import {
  Ed25519PrivateJwkSchema,
  Ed25519PublicJwkSchema,
  jsonSetting,
  type Ed25519PrivateJwk,
  type Ed25519PublicJwk,
} from './auth/keys.js';
import { LOG_LEVELS, type LogLevel } from './logging/logger.js';

export const AppEnvSchema = z.enum(['local', 'test', 'staging', 'production']);
export type AppEnv = z.infer<typeof AppEnvSchema>;

/** An origin like `http://localhost:5173`: scheme, host and optional port, with no path. */
const OriginSchema = z
  .string()
  .trim()
  .refine((value) => {
    try {
      const url = new URL(value);
      return (url.protocol === 'http:' || url.protocol === 'https:') && url.origin === value;
    } catch {
      return false;
    }
  }, 'Must be an origin such as https://example.com, with no path or trailing slash.');

export const SettingsSchema = z.object({
  APP_ENV: AppEnvSchema,
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  MONGODB_URI: z
    .string()
    .trim()
    .regex(
      /^mongodb(\+srv)?:\/\/\S+$/,
      'Must be a mongodb:// or mongodb+srv:// connection string.',
    ),
  WEB_ORIGIN: OriginSchema,
  // The built web app to serve (AR-0376, 0117), e.g. apps/web/dist. Set on Render, where the API
  // serves the app at its own address; unset elsewhere (the web dev server serves it locally).
  WEB_APP_DIR: z.string().trim().min(1).optional(),
  LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
  // How many proxies in front of the API to trust for the client IP (X-Forwarded-For). The default
  // is 1 in staging and production and 0 elsewhere; Render needs 3, set in render.yaml (0114).
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).optional(),
  // The Ed25519 private key that signs access tokens, as a JWK with a `kid` (AR-0025).
  // `npm run auth:keygen` makes one. Secret: .env locally, the Render dashboard deployed.
  ACCESS_TOKEN_SIGNING_KEY: jsonSetting(Ed25519PrivateJwkSchema, 'an Ed25519 private JWK'),
  // Optional: previous public keys (a JSON array of JWKs) that still verify during a rotation.
  ACCESS_TOKEN_PREVIOUS_KEYS: jsonSetting(
    z.array(Ed25519PublicJwkSchema).max(5),
    'an array of Ed25519 public JWKs',
  ).optional(),
  // The current Terms of Service version (AR-0027). Sign-up must accept it; raising it asks every
  // account to accept again at its next sign-in.
  TERMS_VERSION: TermsVersionSchema.default('1'),
  // Google sign-in (AR-0031): the OAuth client from Google's console. Both or neither; without
  // them the provider is off. The secret is secret: .env locally, the Render dashboard deployed.
  GOOGLE_CLIENT_ID: z.string().trim().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().trim().min(1).optional(),
  // Discord sign-in (AR-0032): the application's OAuth2 client from Discord's developer portal.
  // Both or neither, like Google's.
  DISCORD_CLIENT_ID: z.string().trim().min(1).optional(),
  DISCORD_CLIENT_SECRET: z.string().trim().min(1).optional(),
  // Dev tools (AR-0039, 0051): on by default in local and test, off in staging and production.
  // Turning them on in staging or production stops the API at startup.
  DEV_TOOLS: z.enum(['on', 'off']).optional(),
  // AI text (AR-0066, 0083 65f): off by default in local and test, where templates are used; on by
  // default in staging and production. Until E33 the AI writer does nothing either way.
  AI_TEXT: z.enum(['on', 'off']).optional(),
  // A throwaway database instead of astral-reach-<APP_ENV> (AR-0062): the browser tests start the
  // API on a fresh one and drop it afterward. Test only, and only names the drop guard accepts.
  DATABASE_NAME: z
    .string()
    .regex(
      /^astral-reach-test-[a-z0-9-]+$/,
      'Must be a throwaway test database: astral-reach-test-….',
    )
    .optional(),
});

/** How to fill in a missing setting, where it isn't obvious. */
const MISSING_HINTS: Readonly<Record<string, string>> = {
  ACCESS_TOKEN_SIGNING_KEY:
    'Run `npm run auth:keygen` and add its ACCESS_TOKEN_SIGNING_KEY=… line to .env (or the Render dashboard).',
};

/** Settings after validation, with names the rest of the API uses. */
export interface Settings {
  readonly appEnv: AppEnv;
  readonly port: number;
  readonly mongodbUri: string;
  readonly webOrigin: string;
  /** The built web app's folder, served by the API when set (AR-0376). */
  readonly webAppDir?: string;
  readonly logLevel: LogLevel;
  /** Proxies trusted for the client IP (Express `trust proxy`); 0 means use the socket address. */
  readonly trustProxyHops: number;
  /** Signs access tokens (AR-0025). */
  readonly accessTokenSigningKey: Ed25519PrivateJwk;
  /** Previous public keys that still verify access tokens. */
  readonly accessTokenPreviousKeys: readonly Ed25519PublicJwk[];
  /** The current Terms of Service version (AR-0027). */
  readonly termsVersion: string;
  /** Google's OAuth client (AR-0031); absent when Google sign-in is off. */
  readonly google?: OAuthClient;
  /** Discord's OAuth client (AR-0032); absent when Discord sign-in is off. */
  readonly discord?: OAuthClient;
  /** Whether dev tools are on (AR-0039): only ever true in local and test. */
  readonly devTools: boolean;
  /** Whether the AI writer hook runs (AR-0066); off means templates only. */
  readonly aiText: boolean;
  /** A throwaway test database in place of astral-reach-<APP_ENV> (AR-0062); test only. */
  readonly databaseName?: string;
}

/** A provider's OAuth client (AR-0031). The secret never appears in logs or errors. */
export interface OAuthClient {
  readonly clientId: string;
  readonly clientSecret: string;
}

/** Whether an environment may run dev tools at all (0051): local and test only. */
export function devToolsAllowed(appEnv: AppEnv): boolean {
  return appEnv === 'local' || appEnv === 'test';
}

/** Whether AI text is on when AI_TEXT is unset (0083 65f): off in local and test. */
export function aiTextByDefault(appEnv: AppEnv): boolean {
  return !devToolsAllowed(appEnv);
}

/** Thrown when settings are invalid. `problems` lists each bad setting by name, without values. */
export class SettingsError extends Error {
  readonly problems: readonly string[];

  constructor(problems: readonly string[]) {
    super(`Invalid API settings:\n${problems.map((problem) => `  - ${problem}`).join('\n')}`);
    this.name = 'SettingsError';
    this.problems = problems;
  }
}

type Environment = Readonly<Record<string, string | undefined>>;

/** Validates settings from an environment (usually `process.env`). Throws `SettingsError`. */
export function loadSettings(env: Environment): Settings {
  // Treat empty strings as missing, so `PORT=` falls back to its default and `APP_ENV=` is reported.
  const present = Object.fromEntries(
    Object.keys(SettingsSchema.shape).map((key) => [key, env[key] === '' ? undefined : env[key]]),
  );
  const result = SettingsSchema.safeParse(present);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => {
      const name = issue.path.join('.') || '(settings)';
      const missing = issue.path.length === 1 && present[name] === undefined;
      if (!missing) return `${name}: ${issue.message}`;
      const hint = MISSING_HINTS[name];
      return hint === undefined ? `${name} is required.` : `${name} is required. ${hint}`;
    });
    throw new SettingsError(problems);
  }
  const {
    APP_ENV,
    PORT,
    MONGODB_URI,
    WEB_ORIGIN,
    WEB_APP_DIR,
    LOG_LEVEL,
    TRUST_PROXY_HOPS,
    ACCESS_TOKEN_SIGNING_KEY,
    ACCESS_TOKEN_PREVIOUS_KEYS,
    TERMS_VERSION,
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    DISCORD_CLIENT_ID,
    DISCORD_CLIENT_SECRET,
    DEV_TOOLS,
    AI_TEXT,
    DATABASE_NAME,
  } = result.data;
  const google = oauthClient('GOOGLE', GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET);
  const discord = oauthClient('DISCORD', DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET);
  if (DEV_TOOLS === 'on' && !devToolsAllowed(APP_ENV)) {
    throw new SettingsError([
      `DEV_TOOLS: dev tools are refused when APP_ENV is ${APP_ENV}. Remove DEV_TOOLS or set it to off.`,
    ]);
  }
  if (DATABASE_NAME !== undefined && APP_ENV !== 'test') {
    throw new SettingsError([
      `DATABASE_NAME: only APP_ENV test may use another database (APP_ENV is ${APP_ENV}).`,
    ]);
  }
  return Object.freeze({
    appEnv: APP_ENV,
    port: PORT,
    mongodbUri: MONGODB_URI,
    webOrigin: WEB_ORIGIN,
    ...(WEB_APP_DIR === undefined ? {} : { webAppDir: WEB_APP_DIR }),
    logLevel: LOG_LEVEL,
    trustProxyHops: TRUST_PROXY_HOPS ?? (APP_ENV === 'staging' || APP_ENV === 'production' ? 1 : 0),
    accessTokenSigningKey: ACCESS_TOKEN_SIGNING_KEY,
    accessTokenPreviousKeys: ACCESS_TOKEN_PREVIOUS_KEYS ?? [],
    termsVersion: TERMS_VERSION,
    ...(google === undefined ? {} : { google }),
    ...(discord === undefined ? {} : { discord }),
    devTools: DEV_TOOLS === undefined ? devToolsAllowed(APP_ENV) : DEV_TOOLS === 'on',
    aiText: AI_TEXT === undefined ? aiTextByDefault(APP_ENV) : AI_TEXT === 'on',
    ...(DATABASE_NAME === undefined ? {} : { databaseName: DATABASE_NAME }),
  });
}

/** A provider's client from its two settings: both, or neither (the provider is off). */
function oauthClient(
  prefix: string,
  clientId: string | undefined,
  clientSecret: string | undefined,
): OAuthClient | undefined {
  if (clientId === undefined && clientSecret === undefined) return undefined;
  if (clientId === undefined || clientSecret === undefined) {
    const missing = clientId === undefined ? `${prefix}_CLIENT_ID` : `${prefix}_CLIENT_SECRET`;
    throw new SettingsError([
      `${missing} is required when the other ${prefix} setting is set (set both, or neither).`,
    ]);
  }
  return { clientId, clientSecret };
}
