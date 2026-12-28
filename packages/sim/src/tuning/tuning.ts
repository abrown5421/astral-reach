// The tuning registry: every provisional or settled number the rules use (0090 T2).
//
// Add entries with the ticket that needs them, grouped by area. Each one carries its unit, a short
// description, and the numbers question it belongs to until a decision settles it. Values that
// change generation belong to the generator version (AR-0006).

import { gameYears, GameDurationSchema } from '../time/index.js';
import { z } from 'zod';
import { defineTuning, entry } from './define.js';

const range = z.tuple([z.number().positive(), z.number().positive()]);

/** One star class's weight and physical ranges (AR-0070). */
const StarClassTuningSchema = z.strictObject({
  weight: z.number().min(0),
  mass: range,
  radius: range.optional(),
  temperature: range.optional(),
});
export const tuning = defineTuning({
  engine: {
    maxTimerResolutionsPerAdvance: entry({
      schema: z.number().int().min(1),
      value: 10_000,
      unit: 'count',
      description:
        'Safety limit: the most timers one advanceTo call may resolve before returning a typed error instead of looping forever.',
      source: { engine: 'AR-0010' },
    }),
    maxRequestBodyBytes: entry({
      schema: z.number().int().min(1024),
      value: 100 * 1024,
      unit: 'bytes',
      description:
        'The largest JSON request body the API accepts; larger bodies get 413. Commands are small, so 100 KiB leaves wide room.',
      source: { engine: 'AR-0013' },
    }),
    commandAttempts: entry({
      schema: z.number().int().min(1).max(20),
      value: 5,
      unit: 'count',
      description:
        'How many times the command path loads, applies and saves before giving up on a galaxy that keeps changing underneath it (409).',
      source: { engine: 'AR-0020' },
    }),
    defaultRateLimitMax: entry({
      schema: z.number().int().min(1),
      value: 300,
      unit: 'count',
      description:
        'The general rate limit on the command and read paths: requests one client IP may make per window before 429. Generous, since the client polls views; abuse protection, not pacing.',
      source: { engine: 'AR-0022' },
    }),
    defaultRateLimitWindow: entry({
      schema: z.number().int().min(1000),
      value: 60_000,
      unit: 'realDuration',
      description: 'The window (real milliseconds) the general rate limit counts over.',
      source: { engine: 'AR-0022' },
    }),
    accessTokenLifetime: entry({
      schema: z.number().int().min(60_000),
      value: 15 * 60_000,
      unit: 'realDuration',
      description:
        'How long an access token (a signed JWT) is valid, in real milliseconds. Short, because a stolen token works until it expires; refresh tokens (AR-0026) renew it.',
      source: { engine: 'AR-0025' },
    }),
    refreshTokenLifetime: entry({
      schema: z
        .number()
        .int()
        .min(60 * 60_000),
      value: 30 * 24 * 60 * 60_000,
      unit: 'realDuration',
      description:
        'How long a refresh token is valid, in real milliseconds (30 days). Each refresh replaces it with a new one, so an active player stays signed in; 30 days without a visit signs them out.',
      source: { engine: 'AR-0026' },
    }),
    signInRateLimitMax: entry({
      schema: z.number().int().min(1),
      value: 10,
      unit: 'count',
      description:
        'Sign-in attempts (POST /api/auth/sign-in) allowed per window, counted separately for each client IP and each email address, before 429. Slows password guessing. Malformed requests do not count.',
      source: { engine: 'AR-0028' },
    }),
    signInRateLimitWindow: entry({
      schema: z.number().int().min(1000),
      value: 15 * 60_000,
      unit: 'realDuration',
      description: 'The window (real milliseconds) the sign-in limit counts over.',
      source: { engine: 'AR-0028' },
    }),
    signUpRateLimitMax: entry({
      schema: z.number().int().min(1),
      value: 10,
      unit: 'count',
      description:
        'Sign-ups (POST /api/auth/sign-up) allowed per window, counted separately for each client IP and each email address, before 429. Only well-formed requests count, so a player who fumbles the password rules is not locked out; enough for a shared household or office IP.',
      source: { engine: 'AR-0028' },
    }),
    signUpRateLimitWindow: entry({
      schema: z.number().int().min(1000),
      value: 60 * 60_000,
      unit: 'realDuration',
      description: 'The window (real milliseconds) the sign-up limit counts over.',
      source: { engine: 'AR-0028' },
    }),
    emailVerificationTokenLifetime: entry({
      schema: z.number().int().min(60_000),
      value: 24 * 60 * 60_000,
      unit: 'realDuration',
      description:
        'How long an email verification link works, in real milliseconds (a day). Single use; asking for a new one replaces it.',
      source: { engine: 'AR-0029' },
    }),
    resendVerificationRateLimitMax: entry({
      schema: z.number().int().min(1),
      value: 3,
      unit: 'count',
      description:
        'Verification emails a signed-in account may ask for again (POST /api/auth/resend-verification) per window, before 429.',
      source: { engine: 'AR-0029' },
    }),
    resendVerificationRateLimitWindow: entry({
      schema: z.number().int().min(1000),
      value: 60 * 60_000,
      unit: 'realDuration',
      description: 'The window (real milliseconds) the resend-verification limit counts over.',
      source: { engine: 'AR-0029' },
    }),
    deleteAccountRateLimitMax: entry({
      schema: z.number().int().min(1),
      value: 5,
      unit: 'count',
      description:
        'Account deletion attempts (POST /api/me/delete, which checks the password) per account and per IP per window, before 429.',
      source: { engine: 'AR-0037' },
    }),
    deleteAccountRateLimitWindow: entry({
      schema: z.number().int().min(1000),
      value: 15 * 60_000,
      unit: 'realDuration',
      description: 'The window (real milliseconds) the account deletion limit counts over.',
      source: { engine: 'AR-0037' },
    }),
    passwordResetTokenLifetime: entry({
      schema: z.number().int().min(60_000),
      value: 60 * 60_000,
      unit: 'realDuration',
      description:
        'How long a password reset link works, in real milliseconds (an hour). Single use; asking again replaces it.',
      source: { engine: 'AR-0030' },
    }),
    requestResetRateLimitMax: entry({
      schema: z.number().int().min(1),
      value: 5,
      unit: 'count',
      description:
        'Password reset requests (POST /api/auth/request-reset) allowed per window, counted separately for each client IP and each email address, before 429. Limits how many reset emails anyone can trigger.',
      source: { engine: 'AR-0030' },
    }),
    requestResetRateLimitWindow: entry({
      schema: z.number().int().min(1000),
      value: 60 * 60_000,
      unit: 'realDuration',
      description: 'The window (real milliseconds) the reset-request limit counts over.',
      source: { engine: 'AR-0030' },
    }),
    displayNameMinLength: entry({
      schema: z.number().int().min(1),
      value: 3,
      unit: 'count',
      description: 'The shortest display name allowed, in characters (after trimming).',
      source: { engine: 'AR-0035' },
    }),
    displayNameMaxLength: entry({
      schema: z.number().int().min(1).max(100),
      value: 32,
      unit: 'count',
      description:
        'The longest display name allowed, in characters. Stored accounts allow up to 100, so this can rise without a migration.',
      source: { engine: 'AR-0035' },
    }),
    displayNameChangeRateLimitMax: entry({
      schema: z.number().int().min(1),
      value: 5,
      unit: 'count',
      description:
        'Display name changes (PATCH /api/me) an account may make per window, before 429. Limits churn and abuse; reading the profile is not limited by it.',
      source: { engine: 'AR-0035' },
    }),
    displayNameChangeRateLimitWindow: entry({
      schema: z.number().int().min(1000),
      value: 24 * 60 * 60_000,
      unit: 'realDuration',
      description:
        'The window (real milliseconds) the display name change limit counts over (a day).',
      source: { engine: 'AR-0035' },
    }),
    insigniaChangeRateLimitMax: entry({
      schema: z.number().int().min(1),
      value: 15,
      unit: 'count',
      description:
        'Insignia saves (PUT and DELETE /api/me/insignia) an account may make per window, before 429. The builder saves only on Save, so this only stops scripted churn.',
      source: { settled: '0121' },
    }),
    insigniaChangeRateLimitWindow: entry({
      schema: z.number().int().min(1000),
      value: 60 * 60_000,
      unit: 'realDuration',
      description:
        'The window (real milliseconds) the Insignia change limit counts over (an hour).',
      source: { engine: 'AR-0385' },
    }),
    viewRefreshInterval: entry({
      schema: z.number().int().min(5_000),
      value: 30_000,
      unit: 'realDuration',
      description:
        'How often the web app fetches a fresh Commander view while its tab is visible (real milliseconds). Two requests a minute sit far inside the general rate limit.',
      source: { engine: 'AR-0058' },
    }),
    viewRefreshMaxBackoff: entry({
      schema: z.number().int().min(30_000),
      value: 5 * 60_000,
      unit: 'realDuration',
      description:
        'The longest the web app waits between view fetches while they keep failing; the wait doubles from the refresh interval up to this (real milliseconds). A longer Retry-After wins.',
      source: { engine: 'AR-0058' },
    }),
    timerEndRefreshDelay: entry({
      schema: z.number().int().min(0).max(30_000),
      value: 1_500,
      unit: 'realDuration',
      description:
        'How long after a visible timer reaches zero the web app fetches a fresh view (real milliseconds): a moment for the request to arrive after the end time on the server.',
      source: { engine: 'AR-0058' },
    }),
    devRateLimitMax: entry({
      schema: z.number().int().min(1),
      value: 3,
      unit: 'count',
      description:
        'Local and test only: the deliberately low limit on GET /dev/rate-limit-check, so a 429 is easy to see (per IP, per default window).',
      source: { engine: 'AR-0022' },
    }),
  },
  // Galaxy generation (AR-0068, 0094). Provisional, tracked as Q115. These feed generation, so
  // they belong to the generator version (AR-0006): a change needs a new version (AR-0079).
  generation: {
    discRadius: entry({
      schema: z.number().positive(),
      value: 5000,
      unit: 'distance',
      description:
        'The galaxy disc radius in light-years before seeded variation (about 10,000 ly across, 0094 G1).',
      source: { question: 'Q115' },
    }),
    discRadiusVariation: entry({
      schema: z.number().min(0).max(0.5),
      value: 0.06,
      unit: 'fraction',
      description:
        'How far a galaxy’s radius may differ from discRadius, either way, as a fraction.',
      source: { question: 'Q115' },
    }),
    armCountMin: entry({
      schema: z.number().int().min(1),
      value: 2,
      unit: 'count',
      description: 'The fewest spiral arms a galaxy has.',
      source: { question: 'Q115' },
    }),
    armCountMax: entry({
      schema: z.number().int().min(1),
      value: 5,
      unit: 'count',
      description: 'The most spiral arms a galaxy has.',
      source: { question: 'Q115' },
    }),
    armTwistMin: entry({
      schema: z.number().positive(),
      value: 1.4,
      unit: 'multiplier',
      description:
        'The loosest arm winding: radians an arm turns per e-fold of distance from the core.',
      source: { question: 'Q115' },
    }),
    armTwistMax: entry({
      schema: z.number().positive(),
      value: 3.2,
      unit: 'multiplier',
      description:
        'The tightest arm winding: radians an arm turns per e-fold of distance from the core.',
      source: { question: 'Q115' },
    }),
    armWidth: entry({
      schema: z.number().positive(),
      value: 550,
      unit: 'distance',
      description:
        'How wide a spiral arm is (light-years from its center line to where density has dropped by about two thirds).',
      source: { question: 'Q115' },
    }),
    interArmDensity: entry({
      schema: z.number().min(0).max(1),
      value: 0.3,
      unit: 'fraction',
      description: 'Star density between the arms, relative to an arm’s center line.',
      source: { question: 'Q115' },
    }),
    coreRadiusMin: entry({
      schema: z.number().min(0.01).max(0.5),
      value: 0.08,
      unit: 'fraction',
      description: 'The smallest core radius, as a fraction of the disc radius.',
      source: { question: 'Q115' },
    }),
    coreRadiusMax: entry({
      schema: z.number().min(0.01).max(0.5),
      value: 0.13,
      unit: 'fraction',
      description: 'The largest core radius, as a fraction of the disc radius.',
      source: { question: 'Q115' },
    }),
    voidCountMin: entry({
      schema: z.number().int().min(0),
      value: 3,
      unit: 'count',
      description: 'The fewest voids (sparse patches) in a galaxy.',
      source: { question: 'Q115' },
    }),
    voidCountMax: entry({
      schema: z.number().int().min(0),
      value: 6,
      unit: 'count',
      description: 'The most voids in a galaxy.',
      source: { question: 'Q115' },
    }),
    voidRadiusMin: entry({
      schema: z.number().positive(),
      value: 250,
      unit: 'distance',
      description: 'The smallest void radius in light-years.',
      source: { question: 'Q115' },
    }),
    voidRadiusMax: entry({
      schema: z.number().positive(),
      value: 650,
      unit: 'distance',
      description: 'The largest void radius in light-years.',
      source: { question: 'Q115' },
    }),
    voidDepth: entry({
      schema: z.number().min(0).max(1),
      value: 0.85,
      unit: 'fraction',
      description: 'How much of the star density a void removes at its center.',
      source: { question: 'Q115' },
    }),
    sectorSize: entry({
      schema: z.number().positive(),
      value: 1000,
      unit: 'distance',
      description:
        'The side of a square sector cell in light-years (about 80 fall inside the disc, 0094 G1).',
      source: { question: 'Q115' },
    }),
    startMinSpacing: entry({
      schema: z.number().positive(),
      value: 1700,
      unit: 'distance',
      description:
        'The least distance between two starting-region centers in light-years (0094 G1).',
      source: { question: 'Q115' },
    }),
    startCoreClearance: entry({
      schema: z.number().min(1),
      value: 1.6,
      unit: 'multiplier',
      description:
        'Starting-region centers stay at least this many core radii from the galaxy center, out of the densest core.',
      source: { question: 'Q115' },
    }),
    startRimLimit: entry({
      schema: z.number().min(0.5).max(1),
      value: 0.94,
      unit: 'fraction',
      description:
        'Starting-region centers stay within this fraction of the disc radius, off the thin rim.',
      source: { question: 'Q115' },
    }),
    subCellSize: entry({
      schema: z.number().positive(),
      value: 50,
      unit: 'distance',
      description:
        'The side of a sub-cell in light-years: sectors split into these for lazy star placement (AR-0069). Must divide sectorSize.',
      source: { question: 'Q115' },
    }),
    starsPerSubCellAtPeak: entry({
      schema: z.number().int().min(1),
      value: 14,
      unit: 'count',
      description:
        'Candidate stars drawn per sub-cell; each is kept with probability equal to the star density there, so peak density gives neighbors about 7 ly apart (5–10 ly in the arms, 0094 G1).',
      source: { question: 'Q115' },
    }),
    minStarSpacing: entry({
      schema: z.number().positive(),
      value: 2.5,
      unit: 'distance',
      description:
        'No two stars are closer than this many light-years, across sub-cell and sector borders too.',
      source: { question: 'Q115' },
    }),
    starClasses: entry({
      schema: z.strictObject({
        redDwarf: StarClassTuningSchema,
        orangeDwarf: StarClassTuningSchema,
        yellowStar: StarClassTuningSchema,
        whiteStar: StarClassTuningSchema,
        blueWhiteStar: StarClassTuningSchema,
        blueStar: StarClassTuningSchema,
        redGiant: StarClassTuningSchema,
        whiteDwarf: StarClassTuningSchema,
        pulsar: StarClassTuningSchema,
      }),
      value: {
        redDwarf: { weight: 0.625, mass: [0.08, 0.45] },
        orangeDwarf: { weight: 0.15, mass: [0.45, 0.8] },
        yellowStar: { weight: 0.09, mass: [0.8, 1.04] },
        whiteStar: { weight: 0.045, mass: [1.04, 1.4] },
        blueWhiteStar: { weight: 0.015, mass: [1.4, 2.1] },
        blueStar: { weight: 0.004, mass: [2.1, 16] },
        redGiant: { weight: 0.015, mass: [0.8, 3], radius: [10, 60], temperature: [3300, 4800] },
        whiteDwarf: {
          weight: 0.05,
          mass: [0.5, 1.2],
          radius: [0.008, 0.02],
          temperature: [6500, 25000],
        },
        pulsar: {
          weight: 0.006,
          mass: [1.2, 2.1],
          radius: [1.4e-5, 1.4e-5],
          temperature: [3e5, 1e6],
        },
      },
      unit: 'fraction',
      description:
        "Star classes (AR-0070, 0094 G3): each main star's class is drawn by weight (mostly small cool stars). Mass is in solar masses; main-sequence classes get radius, brightness and temperature from mass, while red giants, white dwarfs and pulsars draw radius (solar radii) and temperature (kelvin) and get brightness from those.",
      source: { question: 'Q115' },
    }),
    binaryChance: entry({
      schema: z.number().min(0).max(1),
      value: 0.28,
      unit: 'fraction',
      description: 'The share of systems with exactly two stars.',
      source: { question: 'Q115' },
    }),
    tripleChance: entry({
      schema: z.number().min(0).max(1),
      value: 0.04,
      unit: 'fraction',
      description: 'The share of systems with three stars.',
      source: { question: 'Q115' },
    }),
    closeCompanionChance: entry({
      schema: z.number().min(0).max(1),
      value: 0.25,
      unit: 'fraction',
      description:
        'The share of second stars on a close orbit, which planets circle along with the main star; the rest are wide and keep their own distance.',
      source: { question: 'Q115' },
    }),
    closeCompanionSeparation: entry({
      schema: z.tuple([z.number().positive(), z.number().positive()]),
      value: [0.05, 0.8],
      unit: 'distance',
      description:
        "A close companion's distance from the main star, in astronomical units (drawn evenly on a log scale).",
      source: { question: 'Q115' },
    }),
    wideCompanionSeparation: entry({
      schema: z.tuple([z.number().positive(), z.number().positive()]),
      value: [20, 2000],
      unit: 'distance',
      description:
        "A wide companion's distance from the main star, in astronomical units (drawn evenly on a log scale). A third star is always wide and at least five times farther out than the second.",
      source: { question: 'Q115' },
    }),
    companionMassRatio: entry({
      schema: z.tuple([z.number().positive(), z.number().max(1)]),
      value: [0.15, 1],
      unit: 'fraction',
      description: "A companion's mass as a share of a main-sequence main star's mass.",
      source: { question: 'Q115' },
    }),
    flareStarChance: entry({
      schema: z.number().min(0).max(1),
      value: 0.35,
      unit: 'fraction',
      description: 'The share of red dwarfs that flare, a radiation hazard for their worlds.',
      source: { question: 'Q115' },
    }),
    habitableZoneFlux: entry({
      schema: z.tuple([z.number().positive(), z.number().positive()]),
      value: [1.1, 0.36],
      unit: 'multiplier',
      description:
        "The habitable zone's inner and outer edges, as starlight relative to what Earth gets: an orbit is inside the zone where the central stars' light is between these.",
      source: { question: 'Q115' },
    }),
    voidStartClearance: entry({
      schema: z.number().min(0),
      value: 300,
      unit: 'distance',
      description:
        'Voids keep at least this many light-years between their edge and any starting-region center.',
      source: { question: 'Q115' },
    }),
  },
  lifecycle: {
    neglectGracePeriod: entry({
      schema: GameDurationSchema,
      value: gameYears(3),
      unit: 'gameDuration',
      description:
        'How long a Commander can be away before neglect decay starts (about 3 real days, 0013).',
      source: { question: 'Q117' },
    }),
  },
});

export type Tuning = typeof tuning;
