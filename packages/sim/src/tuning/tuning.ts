// The tuning registry: every provisional or settled number the rules use (0090 T2).
//
// Add entries with the ticket that needs them, grouped by area. Each one carries its unit, a short
// description, and the numbers question it belongs to until a decision settles it. Values that
// change generation belong to the generator version (AR-0006).

import { gameDays, gameMinutes, gameMonths, gameYears, GameDurationSchema } from '../time/index.js';
import { z } from 'zod';
import { ARCHETYPE_VALUES, ArchetypeTableSchema } from './archetypes.js';
import { defineTuning, entry } from './define.js';

/** Injury severities, as a tuning value (AR-0167). */
const InjurySeverityTuning = z.enum(['minor', 'serious', 'critical']);

const range = z.tuple([z.number().positive(), z.number().positive()]);
const shareRange = z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]);

const weight = z.number().min(0);

/** One fabrication recipe (Q99): kg in, [output, kg] out, game days a batch takes, facility. */
const recipe = (
  id: string,
  name: string,
  inputs: Record<string, number>,
  [output, kg]: [string, number],
  days: number,
  facility: 'vessel' | 'fabricator' = 'vessel',
) => ({ id, name, inputs, output: { id: output, kg }, time: gameDays(days), facility });

/** One consumable boost's numbers (AR-0147). */
const boost = z.strictObject({
  kg: z.number().positive(),
  effect: z.number().min(0),
  risk: z.number().min(0).max(1),
});

/** What one jump drive stage needs (AR-0149). */
const upgrade = z.strictObject({
  engineeringLevel: z.number().int().min(1).max(5),
  time: GameDurationSchema,
  materials: z.record(z.string(), z.number().positive()),
});

/** Body-type odds in one orbit zone (AR-0071). */
const BodyTypeWeightsSchema = z.strictObject({
  rocky: weight,
  superEarth: weight,
  ocean: weight,
  ice: weight,
  gasGiant: weight,
  iceGiant: weight,
  dwarf: weight,
  asteroidBelt: weight,
});

const countRange = z.tuple([z.number().int().min(0), z.number().int().min(0)]);
const yearRange = z.tuple([z.number(), z.number()]);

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
    eventLogLimit: entry({
      schema: z.number().int().min(1),
      value: 100,
      unit: 'count',
      description:
        'How many recent events each Commander\'s log keeps for the "while you were away" report (AR-0098); older ones drop off.',
      source: { engine: 'AR-0098' },
    }),
    visitSaveInterval: entry({
      schema: z.number().int().min(0),
      value: 5 * 60_000,
      unit: 'realDuration',
      description:
        "How stale (real milliseconds) a Commander's stored last visit must be before a read saves a new one, so polling reads don't write the galaxy each time.",
      source: { engine: 'AR-0096' },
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
  // Habitability (AR-0072, 0065 10a–10d). Provisional, tracked as Q95. Each factor is rated on the
  // tier scale; a world's tier is its worst factor.
  habitability: {
    gravityBands: entry({
      schema: z.tuple([range, range, range, range]),
      value: [
        [0.8, 1.2],
        [0.6, 1.5],
        [0.4, 2],
        [0.2, 3],
      ],
      unit: 'multiplier',
      description:
        'Surface gravity (Earth = 1) bands for Ideal, Habitable, Marginal and Harsh; outside the last is Hostile.',
      source: { question: 'Q95' },
    }),
    temperatureBands: entry({
      schema: z.tuple([range, range, range, range]),
      value: [
        [278, 298],
        [258, 313],
        [243, 323],
        [193, 363],
      ],
      unit: 'amount',
      description:
        'Mean surface temperature (kelvin) bands for Ideal, Habitable, Marginal and Harsh; outside the last is Hostile.',
      source: { question: 'Q95' },
    }),
    radiationLimits: entry({
      schema: z.tuple([z.number(), z.number(), z.number(), z.number()]),
      value: [2, 5, 20, 100],
      unit: 'multiplier',
      description:
        'Surface radiation (Earth = 1) limits for Ideal, Habitable, Marginal and Harsh; above the last is Hostile.',
      source: { question: 'Q95' },
    }),
    idealPressure: entry({
      schema: range,
      value: [0.8, 1.5],
      unit: 'amount',
      description:
        'A breathable atmosphere is Ideal within this pressure (bars) and Habitable elsewhere in the breathable range (0.5–3 bars).',
      source: { question: 'Q95' },
    }),
    crushingPressure: entry({
      schema: z.number().positive(),
      value: 30,
      unit: 'amount',
      description:
        'Above this pressure (bars) an atmosphere is Hostile; below it a toxic one is Harsh.',
      source: { question: 'Q95' },
    }),
    ceilingSteps: entry({
      schema: z.tuple([weight, weight, weight, weight, weight]),
      value: [0.3, 0.35, 0.2, 0.1, 0.05],
      unit: 'fraction',
      description:
        "Odds that a factor's hidden terraforming ceiling is 0, 1, 2, 3 or 4 tiers better than now (never past Ideal). Gravity can't be terraformed: its ceiling is where it is.",
      source: { question: 'Q95' },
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
    orbitInnerEdge: entry({
      schema: z.number().positive(),
      value: 0.1,
      unit: 'distance',
      description:
        "The innermost orbit, in astronomical units per square root of the central brightness (AR-0071). Never closer than three star radii, or three times a close companion's distance.",
      source: { question: 'Q115' },
    }),
    orbitInnerEdgeMin: entry({
      schema: z.number().positive(),
      value: 0.01,
      unit: 'distance',
      description: 'The innermost orbit is never closer than this, in astronomical units.',
      source: { question: 'Q115' },
    }),
    orbitOuterEdge: entry({
      schema: z.number().positive(),
      value: 60,
      unit: 'distance',
      description:
        'The outermost planet orbit, in astronomical units per solar mass of the main star. A wide companion cuts it to a third of its distance.',
      source: { question: 'Q115' },
    }),
    orbitSpacing: entry({
      schema: z.tuple([z.number().gt(1), z.number().gt(1)]),
      value: [1.4, 2.2],
      unit: 'multiplier',
      description: 'Each orbit is this many times farther out than the one inside it.',
      source: { question: 'Q115' },
    }),
    orbitFillChance: entry({
      schema: z.number().min(0).max(1),
      value: 0.75,
      unit: 'fraction',
      description: 'The chance each orbit holds a body.',
      source: { question: 'Q115' },
    }),
    maxPlanets: entry({
      schema: z.number().int().min(1),
      value: 12,
      unit: 'count',
      description: "The most bodies (planets and belts) orbiting a system's stars.",
      source: { question: 'Q115' },
    }),
    emptySystemChance: entry({
      schema: z.number().min(0).max(1),
      value: 0.03,
      unit: 'fraction',
      description: 'The share of systems with no planets or belts at all (comets may still pass).',
      source: { question: 'Q115' },
    }),
    snowLine: entry({
      schema: z.number().positive(),
      value: 2.7,
      unit: 'distance',
      description:
        'The snow line, in astronomical units per square root of the central brightness: beyond it ice and giants are common.',
      source: { question: 'Q115' },
    }),
    bodyTypeWeights: entry({
      schema: z.strictObject({
        hot: BodyTypeWeightsSchema,
        temperate: BodyTypeWeightsSchema,
        cold: BodyTypeWeightsSchema,
      }),
      value: {
        hot: {
          rocky: 0.45,
          superEarth: 0.25,
          ocean: 0,
          ice: 0,
          gasGiant: 0.05,
          iceGiant: 0,
          dwarf: 0.1,
          asteroidBelt: 0.05,
        },
        temperate: {
          rocky: 0.3,
          superEarth: 0.2,
          ocean: 0.15,
          ice: 0.05,
          gasGiant: 0.08,
          iceGiant: 0.02,
          dwarf: 0.1,
          asteroidBelt: 0.1,
        },
        cold: {
          rocky: 0.05,
          superEarth: 0.05,
          ocean: 0,
          ice: 0.15,
          gasGiant: 0.3,
          iceGiant: 0.25,
          dwarf: 0.12,
          asteroidBelt: 0.08,
        },
      },
      unit: 'fraction',
      description:
        'Body-type odds by orbit zone: hot is inside the habitable zone, temperate from there to the snow line, cold beyond it.',
      source: { question: 'Q115' },
    }),
    bodyRadius: entry({
      schema: z.strictObject({
        rocky: range,
        superEarth: range,
        ocean: range,
        ice: range,
        dwarf: range,
        comet: range,
      }),
      value: {
        rocky: [0.4, 1.3],
        superEarth: [1.3, 2],
        ocean: [0.8, 1.8],
        ice: [0.3, 1.2],
        dwarf: [0.08, 0.35],
        comet: [0.00015, 0.003],
      },
      unit: 'distance',
      description:
        'Radius ranges for solid bodies, in Earth radii; mass follows from radius and type.',
      source: { question: 'Q115' },
    }),
    bodyMass: entry({
      schema: z.strictObject({ gasGiant: range, iceGiant: range, asteroidBelt: range }),
      value: { gasGiant: [30, 1500], iceGiant: [8, 40], asteroidBelt: [0.0001, 0.01] },
      unit: 'amount',
      description:
        "Mass ranges in Earth masses (drawn on a log scale) for giants, whose radius follows from mass, and for a belt's total.",
      source: { question: 'Q115' },
    }),
    moonCount: entry({
      schema: z.strictObject({
        rocky: countRange,
        superEarth: countRange,
        ocean: countRange,
        ice: countRange,
        gasGiant: countRange,
        iceGiant: countRange,
        dwarf: countRange,
      }),
      value: {
        rocky: [0, 1],
        superEarth: [0, 2],
        ocean: [0, 1],
        ice: [0, 1],
        gasGiant: [1, 8],
        iceGiant: [1, 5],
        dwarf: [0, 1],
      },
      unit: 'count',
      description: 'How many moons each planet type has, fewest to most (giants have the most).',
      source: { question: 'Q115' },
    }),
    giantMoonRadius: entry({
      schema: range,
      value: [0.02, 0.45],
      unit: 'distance',
      description: "A giant planet's moon radius, in Earth radii.",
      source: { question: 'Q115' },
    }),
    moonRadiusShare: entry({
      schema: range,
      value: [0.05, 0.3],
      unit: 'fraction',
      description: "A smaller planet's moon radius, as a share of the planet's radius.",
      source: { question: 'Q115' },
    }),
    iceMoonChance: entry({
      schema: z.number().min(0).max(1),
      value: 0.3,
      unit: 'fraction',
      description:
        'The chance a moon inside the snow line is icy rather than rocky; beyond it, every moon is icy.',
      source: { question: 'Q115' },
    }),
    ringChance: entry({
      schema: z.strictObject({ gasGiant: weight, iceGiant: weight, other: weight }),
      value: { gasGiant: 0.5, iceGiant: 0.4, other: 0.03 },
      unit: 'fraction',
      description: 'The chance a planet has rings.',
      source: { question: 'Q115' },
    }),
    cometSlots: entry({
      schema: z.number().int().min(1),
      value: 3,
      unit: 'count',
      description:
        'The most comets in a system; each slot holds one with `cometChance`. A system with no other body keeps one comet (0022).',
      source: { question: 'Q115' },
    }),
    cometChance: entry({
      schema: z.number().min(0).max(1),
      value: 0.4,
      unit: 'fraction',
      description: 'The chance each comet slot holds a comet.',
      source: { question: 'Q115' },
    }),
    cometOrbit: entry({
      schema: range,
      value: [0.6, 3],
      unit: 'multiplier',
      description: "A comet's average orbit distance, as a multiple of the system's outer edge.",
      source: { question: 'Q115' },
    }),
    knownOnArrivalMinRadius: entry({
      schema: z.number().positive(),
      value: 0.7,
      unit: 'distance',
      description:
        'Planets at least this large (Earth radii) are the large planets known on arrival (0054 8a); moons, belts, comets, dwarfs and smaller planets need scanning.',
      source: { question: 'Q115' },
    }),
    albedo: entry({
      schema: z.strictObject({ rocky: range, icy: range }),
      value: { rocky: [0.1, 0.45], icy: [0.45, 0.75] },
      unit: 'fraction',
      description:
        'How much starlight a body reflects (AR-0072): rocky bodies are darker than icy ones. Sets the temperature before any greenhouse warming.',
      source: { question: 'Q115' },
    }),
    greenhouse: entry({
      schema: z.strictObject({
        strength: z.number().min(0),
        nitrogenOxygen: weight,
        nitrogen: weight,
        carbonDioxide: weight,
        methane: weight,
        sulfurDioxide: weight,
        hydrogenHelium: weight,
      }),
      value: {
        strength: 0.187,
        nitrogenOxygen: 1,
        nitrogen: 0.8,
        carbonDioxide: 2.6,
        methane: 2,
        sulfurDioxide: 1.5,
        hydrogenHelium: 0.5,
      },
      unit: 'multiplier',
      description:
        "Greenhouse warming: the bare temperature times strength, times the gas mix's factor, times ln(1 + pressure in bars). Earth gets about 33 K, Venus about 500 K.",
      source: { question: 'Q115' },
    }),
    atmosphere: entry({
      schema: z.strictObject({
        minMass: z.number().positive(),
        pressureSpread: range,
        stripTemperature: z.number().positive(),
        oxygenChance: z.number().min(0).max(1),
      }),
      value: { minMass: 0.05, pressureSpread: [0.1, 5], stripTemperature: 700, oxygenChance: 0.75 },
      unit: 'multiplier',
      description:
        'Atmospheres: bodies under minMass (Earth masses) hold none; otherwise the pressure in bars is mass^1.3 times a log-even draw from pressureSpread, a tenth of that above stripTemperature (kelvin). A wet world in the habitable zone has oxygenChance of a nitrogen-oxygen mix.',
      source: { question: 'Q115' },
    }),
    atmosphereMix: entry({
      schema: z.strictObject({
        hot: z.strictObject({
          nitrogen: weight,
          carbonDioxide: weight,
          methane: weight,
          sulfurDioxide: weight,
        }),
        temperate: z.strictObject({
          nitrogen: weight,
          carbonDioxide: weight,
          methane: weight,
          sulfurDioxide: weight,
        }),
        cold: z.strictObject({
          nitrogen: weight,
          carbonDioxide: weight,
          methane: weight,
          sulfurDioxide: weight,
        }),
      }),
      value: {
        hot: { nitrogen: 0.2, carbonDioxide: 0.5, methane: 0, sulfurDioxide: 0.3 },
        temperate: { nitrogen: 0.55, carbonDioxide: 0.35, methane: 0.05, sulfurDioxide: 0.05 },
        cold: { nitrogen: 0.5, carbonDioxide: 0.2, methane: 0.3, sulfurDioxide: 0 },
      },
      unit: 'fraction',
      description: 'The main gases of an atmosphere without oxygen, by orbit zone.',
      source: { question: 'Q115' },
    }),
    waterAbundance: entry({
      schema: z.strictObject({
        hot: shareRange,
        temperate: shareRange,
        cold: shareRange,
        icy: shareRange,
        ocean: shareRange,
      }),
      value: {
        hot: [0, 0.2],
        temperate: [0, 0.85],
        cold: [0.1, 0.8],
        icy: [0.5, 1],
        ocean: [0.9, 1],
      },
      unit: 'fraction',
      description:
        'How much water a body holds (0 to 1): rocky bodies by orbit zone, icy bodies and ocean worlds by type. Temperature decides whether it is ice or liquid.',
      source: { question: 'Q115' },
    }),
    waterLevels: entry({
      schema: z.tuple([z.number(), z.number(), z.number(), z.number()]),
      value: [0.05, 0.15, 0.35, 0.65],
      unit: 'fraction',
      description:
        'Water abundance cut points: under the first is none, then trace, lakes, seas, and oceans above the last (frozen when too cold).',
      source: { question: 'Q115' },
    }),
    radiation: entry({
      schema: z.strictObject({
        flares: z.number().positive(),
        highRadiation: z.number().positive(),
        magneticFieldMass: z.number().positive(),
      }),
      value: { flares: 5, highRadiation: 25, magneticFieldMass: 0.3 },
      unit: 'multiplier',
      description:
        'Surface radiation relative to Earth: starlight received, times flares or highRadiation for active stars, halved by a magnetic field (bodies of at least magneticFieldMass Earth masses) and cut by the atmosphere (1 / (1 + pressure)).',
      source: { question: 'Q115' },
    }),
    composition: entry({
      schema: z.strictObject({
        rocky: z.strictObject({ metalRich: weight, silicate: weight, carbonRich: weight }),
        small: z.strictObject({ metalRich: weight, silicate: weight, carbonRich: weight }),
      }),
      value: {
        rocky: { metalRich: 0.15, silicate: 0.75, carbonRich: 0.1 },
        small: { metalRich: 0.2, silicate: 0.4, carbonRich: 0.4 },
      },
      unit: 'fraction',
      description:
        'Composition class odds for rocky planets and for small bodies (dwarfs, belts, rocky moons). Icy bodies are ice-rich and giants gaseous. Composition sets which deposits can appear (AR-0074).',
      source: { question: 'Q115' },
    }),
    regionCount: entry({
      schema: z
        .array(z.strictObject({ maxRadius: z.number().positive(), count: countRange }))
        .min(1),
      value: [
        { maxRadius: 0.1, count: [1, 2] },
        { maxRadius: 0.25, count: [2, 4] },
        { maxRadius: 0.5, count: [4, 6] },
        { maxRadius: 1, count: [6, 9] },
        { maxRadius: 1.6, count: [8, 11] },
        { maxRadius: 1000, count: [10, 12] },
      ],
      unit: 'count',
      description:
        'Regions on a body with a surface, by radius (Earth radii): the first band the body fits under; the count is drawn evenly from its range (0065 10e).',
      source: { question: 'Q115' },
    }),
    regionArea: entry({
      schema: range,
      value: [0.5, 1.5],
      unit: 'multiplier',
      description:
        "Each region's relative size is drawn from this range; area shares are those sizes over their total.",
      source: { question: 'Q115' },
    }),
    regionNeighbors: entry({
      schema: z.number().int().min(1),
      value: 3,
      unit: 'count',
      description:
        "Each region borders at least its nearest regionNeighbors regions on the globe (borders go both ways; any separate groups are then joined so each world's map is connected).",
      source: { question: 'Q115' },
    }),
    climate: entry({
      schema: z.strictObject({
        latitudeOffset: z.tuple([z.number(), z.number(), z.number()]),
        airlessSwing: z.number().positive(),
        evenPressure: z.number().positive(),
        bands: z.tuple([z.number(), z.number(), z.number(), z.number()]),
      }),
      value: {
        latitudeOffset: [12, -2, -38],
        airlessSwing: 1.5,
        evenPressure: 2,
        bands: [243, 258, 313, 363],
      },
      unit: 'amount',
      description:
        "Region temperature (kelvin) is the body's mean plus latitudeOffset for its band (equatorial, mid-latitude, polar), scaled by airlessSwing / (1 + pressure / evenPressure) so thick air evens it out. Climate bands cut it into Frozen, Cold, Temperate, Hot and Scorching.",
      source: { question: 'Q115' },
    }),
    terrain: entry({
      schema: z.strictObject({
        weights: z.strictObject({
          plains: weight,
          highlands: weight,
          mountains: weight,
          desert: weight,
          ice: weight,
          wetlands: weight,
          volcanic: weight,
          craters: weight,
          caverns: weight,
        }),
        waterChance: z.strictObject({
          frozen: z.number().min(0).max(1),
          lakes: z.number().min(0).max(1),
          seas: z.number().min(0).max(1),
          oceans: z.number().min(0).max(1),
        }),
        shelfShare: z.number().min(0).max(1),
        airlessCraters: z.number().positive(),
        dryDesert: z.number().positive(),
        frozenIce: z.number().positive(),
        icyBodyIce: z.number().positive(),
        volcanicTemperature: z.number().positive(),
        hotVolcanic: z.number().positive(),
      }),
      value: {
        weights: {
          plains: 3,
          highlands: 2,
          mountains: 2,
          desert: 1,
          ice: 0.5,
          wetlands: 1,
          volcanic: 0.4,
          craters: 0.5,
          caverns: 0.4,
        },
        waterChance: { frozen: 0.5, lakes: 0.1, seas: 0.4, oceans: 0.7 },
        shelfShare: 0.35,
        airlessCraters: 10,
        dryDesert: 4,
        frozenIce: 6,
        icyBodyIce: 4,
        volcanicTemperature: 500,
        hotVolcanic: 4,
      },
      unit: 'multiplier',
      description:
        "Terrain odds. A region is water by its body's water level (waterChance; ice on a frozen world or in a Frozen climate, Ocean Shelf for shelfShare of the rest), otherwise land picked by weights: craters times airlessCraters without air, desert times dryDesert on dry worlds, ice times frozenIce in Frozen climates and icyBodyIce on ice-rich bodies, volcanic times hotVolcanic above volcanicTemperature (kelvin). Every world keeps at least one land region.",
      source: { question: 'Q115' },
    }),
    hazards: entry({
      schema: z.strictObject({
        quakes: z.number().min(0).max(1),
        quakesRugged: z.number().min(0).max(1),
        storms: z.number().min(0).max(1),
        stormsThickAir: z.number().min(0).max(1),
        stormPressure: z.number().positive(),
        thickAirPressure: z.number().positive(),
        flooding: z.number().min(0).max(1),
      }),
      value: {
        quakes: 0.12,
        quakesRugged: 0.4,
        storms: 0.2,
        stormsThickAir: 0.6,
        stormPressure: 0.1,
        thickAirPressure: 5,
        flooding: 0.5,
      },
      unit: 'fraction',
      description:
        'Hazard odds per region: quakes (quakesRugged in mountains and volcanic ground), storms where the air is at least stormPressure bars (stormsThickAir at thickAirPressure or more), flooding in wetlands and on ocean shelves. Volcanism, cave-ins, radiation, toxic air and extreme heat or cold follow from terrain, physics and climate.',
      source: { question: 'Q115' },
    }),
    orbitalSlots: entry({
      schema: z.strictObject({
        planet: countRange,
        giant: countRange,
        moon: countRange,
        dwarf: countRange,
        belt: countRange,
        comet: countRange,
      }),
      value: {
        planet: [2, 4],
        giant: [3, 5],
        moon: [1, 2],
        dwarf: [1, 2],
        belt: [2, 3],
        comet: [1, 1],
      },
      unit: 'count',
      description: 'Orbital Slots for stations and platforms around each kind of body.',
      source: { question: 'Q115' },
    }),
    atmosphereLayers: entry({
      schema: z.tuple([range, range, range]),
      value: [
        [0.1, 1],
        [1, 10],
        [10, 100],
      ],
      unit: 'amount',
      description:
        "Pressure ranges (bars) of a giant's upper, middle and deep Atmosphere Layers; each layer's pressure is a log-even draw and its temperature warms with depth.",
      source: { question: 'Q115' },
    }),
    rarityZones: entry({
      schema: z.tuple([z.number().positive(), z.number().positive(), z.number().positive()]),
      value: [250, 600, 1000],
      unit: 'distance',
      description:
        'Rarity Zone cut points in light-years from the nearest starting-region center: closer than the first is the start zone, then near, far, and remote beyond the last (0094 G4).',
      source: { question: 'Q115' },
    }),
    rarityOdds: entry({
      schema: z.strictObject({
        common: z.tuple([weight, weight, weight, weight]),
        uncommon: z.tuple([weight, weight, weight, weight]),
        rare: z.tuple([weight, weight, weight, weight]),
        veryRare: z.tuple([weight, weight, weight, weight]),
        special: z.number().min(0).max(1),
      }),
      value: {
        common: [0.5, 0.5, 0.5, 0.5],
        uncommon: [0.15, 0.2, 0.25, 0.25],
        rare: [0.02, 0.05, 0.1, 0.15],
        veryRare: [0.003, 0.015, 0.04, 0.08],
        special: 0.04,
      },
      unit: 'fraction',
      description:
        'The chance a place where physics allows a material holds a deposit of it, by rarity and Rarity Zone (start, near, far, remote). Special-place materials (Hadalite, Nullstone) use `special` wherever they can occur.',
      source: { question: 'Q115' },
    }),
    richness: entry({
      schema: z.strictObject({
        spread: range,
        byZone: z.tuple([
          z.number().positive(),
          z.number().positive(),
          z.number().positive(),
          z.number().positive(),
        ]),
      }),
      value: { spread: [0.6, 1.4], byZone: [1, 1.15, 1.35, 1.6] },
      unit: 'multiplier',
      description:
        "A deposit's Richness is a draw from spread times its Rarity Zone's byZone multiplier; it scales the deposit's amount (and, with E15, its yield).",
      source: { question: 'Q115' },
    }),
    depositAmount: entry({
      schema: z.strictObject({ common: range, uncommon: range, rare: range, veryRare: range }),
      value: {
        common: [2000, 20000],
        uncommon: [1000, 8000],
        rare: [200, 2000],
        veryRare: [50, 500],
      },
      unit: 'amount',
      description:
        "A deposit's amount in kg (what it holds when full) before Richness, as a log-even draw by rarity.",
      source: { question: 'Q115' },
    }),
    depositConditions: entry({
      schema: z.strictObject({
        coldIces: z.number().positive(),
        methaneLakes: z.number().positive(),
        methaneLakesPressure: z.number().positive(),
        hydrocarbonChemistry: z.number().positive(),
        phaseIce: z.number().positive(),
        highGravity: z.number().positive(),
      }),
      value: {
        coldIces: 100,
        methaneLakes: 120,
        methaneLakesPressure: 0.5,
        hydrocarbonChemistry: 150,
        phaseIce: 50,
        highGravity: 2.2,
      },
      unit: 'amount',
      description:
        'Physical thresholds in the material table (kelvin, bars, Earth gravities): nitrogen ices below coldIces on cold worlds, methane lakes below methaneLakes with at least methaneLakesPressure of air, hydrocarbon chemistry below hydrocarbonChemistry, Phase Ice below phaseIce, Hadalite at highGravity or more.',
      source: { question: 'Q115' },
    }),
    nutrillium: entry({
      schema: z.strictObject({
        chance: z.tuple([weight, weight, weight, weight]),
        grades: z.tuple([
          z.tuple([weight, weight, weight]),
          z.tuple([weight, weight, weight]),
          z.tuple([weight, weight, weight]),
          z.tuple([weight, weight, weight]),
        ]),
        amount: z.strictObject({ poor: range, standard: range, rich: range }),
        residual: range,
      }),
      value: {
        chance: [0.015, 0.03, 0.05, 0.08],
        grades: [
          [0.6, 0.35, 0.05],
          [0.45, 0.4, 0.15],
          [0.3, 0.45, 0.25],
          [0.2, 0.4, 0.4],
        ],
        amount: { poor: [500, 2000], standard: [1000, 4000], rich: [2000, 8000] },
        residual: [250, 600],
      },
      unit: 'amount',
      description:
        'Nutrillium ore: the chance a solid place holds a graded deposit by Rarity Zone, the poor/standard/rich Ore Grade weights by zone, amounts in kg (before Richness) by grade, and the residual deposit every system keeps (kg; at least the 180 kg the stranding worst case needs, 0062 92d).',
      source: { question: 'Q115' },
    }),
    stageOneRange: entry({
      schema: z.number().positive(),
      value: 15,
      unit: 'distance',
      description:
        'Stage-one jump range in light-years: every arrival system has another system and a Habitable-or-better home world candidate within it (0056 38i, 0065 10c).',
      source: { settled: '0056' },
    }),
    arrivalSearchRadius: entry({
      schema: z.array(z.number().positive()).min(1),
      value: [100, 250, 500, 800],
      unit: 'distance',
      description:
        'Arrival systems are searched for around each starting-region center, nearest first, out to each radius in turn (light-years); the last radius stays well inside half of startMinSpacing.',
      source: { question: 'Q115' },
    }),
    arrivalFloors: entry({
      schema: z.strictObject({
        waterIce: z.number().positive(),
        bauxite: z.number().positive(),
        copperOre: z.number().positive(),
        ironOre: z.number().positive(),
        silicaSand: z.number().positive(),
        regolith: z.number().positive(),
        nutrilliumOre: z.number().positive(),
      }),
      value: {
        waterIce: 2000,
        bauxite: 1000,
        copperOre: 500,
        ironOre: 2000,
        silicaSand: 1000,
        regolith: 1000,
        nutrilliumOre: 1500,
      },
      unit: 'amount',
      description:
        "The least of each guaranteed material (kg) reachable in every arrival system, topped up when the seed falls short: the jump drive repair pool's needs (0056, 0088) and Nutrillium ore for the worst case (residual-grade ore through the crude protocol: the containment chamber, one jump and an NT-8 restock, 0062).",
      source: { question: 'Q115' },
    }),
    sites: entry({
      schema: z.strictObject({
        ruinChance: z.tuple([weight, weight, weight, weight]),
        anomalyChance: z.tuple([weight, weight, weight, weight]),
        stationCount: countRange,
        stationStartClearance: z.number().positive(),
        stationMinSpacing: z.number().positive(),
        stationDiscReach: z.number().positive().max(1),
      }),
      value: {
        ruinChance: [0.002, 0.006, 0.012, 0.02],
        anomalyChance: [0.003, 0.008, 0.012, 0.016],
        stationCount: [7, 12],
        stationStartClearance: 700,
        stationMinSpacing: 1500,
        stationDiscReach: 0.9,
      },
      unit: 'amount',
      description:
        'Sites (0094 G5–G6): the chance a system has a ruin or an anomaly, by Rarity Zone (start, near, far, remote); how many A.R.I. Stations a galaxy has (0080); their least distance from any starting-region center and from each other (light-years; the spacing relaxes if no layout fits); and how far out on the disc they may sit (a fraction of its radius). Station placement numbers belong to Q106.',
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
  // Life generation (AR-0082, 0095). Provisional, tracked as Q116. These feed generation, so they
  // belong to the generator version.
  life: {
    lifeChance: entry({
      schema: z.strictObject({
        chemistry: z.strictObject({
          carbonWater: z.number().min(0).max(1),
          carbonAmmonia: z.number().min(0).max(1),
          carbonMethane: z.number().min(0).max(1),
          silicon: z.number().min(0).max(1),
          energy: z.number().min(0).max(1),
        }),
        atmosphere: z.strictObject({
          breathable: z.number().min(0).max(1),
          thin: z.number().min(0).max(1),
          toxic: z.number().min(0).max(1),
        }),
        water: z.strictObject({
          none: z.number().min(0).max(1),
          trace: z.number().min(0).max(1),
          frozen: z.number().min(0).max(1),
          lakes: z.number().min(0).max(1),
          seas: z.number().min(0).max(1),
          oceans: z.number().min(0).max(1),
        }),
        strongRadiation: z.number().positive(),
        strongRadiationFactor: z.number().min(0).max(1),
        heavyGravity: z.number().positive(),
        heavyGravityFactor: z.number().min(0).max(1),
        subsurfaceIce: z.number().min(0).max(1),
        bareRock: z.number().min(0).max(1),
        energyRadiation: z.number().positive(),
      }),
      value: {
        chemistry: {
          carbonWater: 1,
          carbonAmmonia: 0.9,
          carbonMethane: 0.75,
          silicon: 0.35,
          energy: 0.05,
        },
        atmosphere: { breathable: 1, thin: 0.75, toxic: 0.85 },
        water: { none: 0.35, trace: 0.7, frozen: 0.65, lakes: 0.95, seas: 1, oceans: 1 },
        strongRadiation: 4,
        strongRadiationFactor: 0.75,
        heavyGravity: 3,
        heavyGravityFactor: 0.5,
        subsurfaceIce: 0.07,
        bareRock: 0.008,
        energyRadiation: 20,
      },
      unit: 'fraction',
      description:
        "The chance a world bears life (0095 L1: about 10–15% of worlds). A world with air: its chemistry's base chance (set by temperature: carbon and water, ammonia, methane or silicon), times factors for its air and, for carbon-and-water life, its water; strong radiation (Earth multiples) and heavy gravity (g) cut it. An airless world: hardy life under frozen water, or on bare rock. Where radiation reaches `energyRadiation`, with air or without, only energy life can arise.",
      source: { question: 'Q116' },
    }),
    chemistryBands: entry({
      schema: z.strictObject({
        carbonWater: z.tuple([z.number().positive(), z.number().positive()]),
        carbonAmmonia: z.tuple([z.number().positive(), z.number().positive()]),
        carbonMethane: z.tuple([z.number().positive(), z.number().positive()]),
        silicon: z.tuple([z.number().positive(), z.number().positive()]),
      }),
      value: {
        carbonWater: [240, 400],
        carbonAmmonia: [180, 240],
        carbonMethane: [60, 180],
        silicon: [400, 1000],
      },
      unit: 'amount',
      description:
        'The temperatures (kelvin) where each Biochemistry thrives: a world takes the chemistry its mean temperature falls in, and a region holds more species the nearer its temperature is to the band.',
      source: { question: 'Q116' },
    }),
    richness: entry({
      schema: z.strictObject({
        poor: z.tuple([weight, weight, weight, weight, weight]),
        good: z.tuple([weight, weight, weight, weight, weight]),
        hardyMax: z.number().int().min(0).max(4),
        species: z.tuple([countRange, countRange, countRange, countRange, countRange]),
        nativeLife: z.tuple([
          z.enum(['ideal', 'habitable', 'marginal', 'harsh', 'hostile']),
          z.enum(['ideal', 'habitable', 'marginal', 'harsh', 'hostile']),
          z.enum(['ideal', 'habitable', 'marginal', 'harsh', 'hostile']),
          z.enum(['ideal', 'habitable', 'marginal', 'harsh', 'hostile']),
          z.enum(['ideal', 'habitable', 'marginal', 'harsh', 'hostile']),
        ]),
      }),
      value: {
        poor: [60, 28, 9, 3, 0],
        good: [5, 15, 35, 30, 15],
        hardyMax: 1,
        species: [
          [1, 4],
          [3, 10],
          [10, 30],
          [30, 70],
          [70, 150],
        ],
        nativeLife: ['ideal', 'ideal', 'habitable', 'habitable', 'habitable'],
      },
      unit: 'count',
      description:
        'Biosphere richness (microbial, sparse, moderate, rich, teeming): pick weights for a world just able to hold life (`poor`) and an ideal one (`good`), blended by how suitable it is; the richest hardy life (airless or energy) may be (an index, 1 = sparse); species per richness; and the native-life habitability rating each richness gives.',
      source: { question: 'Q116' },
    }),
    spaceLife: entry({
      schema: z.strictObject({
        giant: z.number().min(0).max(1),
        belt: z.number().min(0).max(1),
        rings: z.number().min(0).max(1),
        species: countRange,
      }),
      value: { giant: 0.06, belt: 0.03, rings: 0.04, species: [1, 6] },
      unit: 'fraction',
      description:
        "Space-dwelling Unclassified Life: the chance a gas or ice giant's atmosphere, an asteroid belt, or a planet's rings hold fauna, and how many species they hold.",
      source: { question: 'Q116' },
    }),
    regionPresence: entry({
      schema: z.strictObject({
        terrain: z.strictObject({
          plains: weight,
          highlands: weight,
          mountains: weight,
          desert: weight,
          ice: weight,
          wetlands: weight,
          volcanic: weight,
          craters: weight,
          caverns: weight,
          oceanShelf: weight,
          ocean: weight,
        }),
        bandFalloff: z.number().positive(),
        jitter: z.tuple([z.number().min(0), z.number().positive()]),
      }),
      value: {
        terrain: {
          plains: 0.9,
          highlands: 0.7,
          mountains: 0.5,
          desert: 0.35,
          ice: 0.3,
          wetlands: 1,
          volcanic: 0.3,
          craters: 0.25,
          caverns: 0.5,
          oceanShelf: 1,
          ocean: 0.85,
        },
        bandFalloff: 30,
        jitter: [0.6, 1.3],
      },
      unit: 'fraction',
      description:
        "The share of a world's species found in a region: by Terrain, times a fall-off for every `bandFalloff` kelvin the region is outside its chemistry's band, times a seeded jitter range. Hardy life under ice or rock ignores terrain.",
      source: { question: 'Q116' },
    }),
    species: entry({
      schema: z.strictObject({
        syntheticChance: z.number().min(0).max(1),
        trophicWeights: z.strictObject({
          producer: weight,
          grazer: weight,
          omnivore: weight,
          predator: weight,
          scavenger: weight,
        }),
        formWeights: z.strictObject({
          individual: weight,
          colonial: weight,
          collective: weight,
          distributed: weight,
        }),
        lengthMeters: z.strictObject({
          microbial: range,
          producer: range,
          grazer: range,
          omnivore: range,
          predator: range,
          scavenger: range,
        }),
        gravitySizeExponent: z.number().min(0),
        massPerCubicMeter: z.number().positive(),
        strengthBase: z.number(),
        durabilityBase: z.number(),
        speedBase: z.number(),
        roleAggression: z.strictObject({
          producer: z.number(),
          grazer: z.number(),
          omnivore: z.number(),
          predator: z.number(),
          scavenger: z.number(),
        }),
        cognition: z.strictObject({
          simpleCap: z.number().min(0).max(100),
          wildCap: z.number().min(0).max(100),
          founder: z.tuple([z.number().min(0).max(100), z.number().min(0).max(100)]),
        }),
        sapience: z.strictObject({
          score: z.number().min(0).max(100),
          floor: z.number().min(0).max(100),
        }),
        disposition: z.strictObject({
          hostile: z.number(),
          friendly: z.number(),
          predatorBias: z.number(),
        }),
        threatScale: z.number().positive(),
        huntableMassKg: range,
        diseaseRisk: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]),
      }),
      value: {
        syntheticChance: 0.015,
        trophicWeights: { producer: 3, grazer: 3, omnivore: 2, predator: 2, scavenger: 1 },
        formWeights: { individual: 10, colonial: 2, collective: 1, distributed: 1 },
        lengthMeters: {
          microbial: [0.000001, 0.0005],
          producer: [0.02, 40],
          grazer: [0.05, 6],
          omnivore: [0.05, 3],
          predator: [0.1, 8],
          scavenger: [0.02, 2],
        },
        gravitySizeExponent: 0.4,
        massPerCubicMeter: 12,
        strengthBase: 35,
        durabilityBase: 35,
        speedBase: 45,
        roleAggression: { producer: 5, grazer: 25, omnivore: 45, predator: 70, scavenger: 35 },
        cognition: { simpleCap: 8, wildCap: 50, founder: [65, 100] },
        sapience: { score: 60, floor: 35 },
        disposition: { hostile: 65, friendly: 25, predatorBias: 10 },
        threatScale: 1.4,
        huntableMassKg: [1, 20000],
        diseaseRisk: [0.02, 0.3],
      },
      unit: 'amount',
      description:
        "Species from physics (AR-0083): the chance a species is synthetic; trophic-role and Life Form weights; typical length (meters) by role (microbes apart), shrunk by gravity to the power `gravitySizeExponent`, with mass `massPerCubicMeter` × length³ (kg); strength, durability and speed bases (percent) before gravity and radiation; each role's typical aggression; cognition caps (simple life, wild animals, and the range an Enclave's founder draws from); sapience (the mean of the cognitive traits must reach `score` and none fall under `floor`); aggression cut-offs for Hostile and Friendly UL (predators lean hostile); threat scale; the masses (kg) that can be hunted; and the disease risk range of carbon-and-water life.",
      source: { question: 'Q116' },
    }),
    populations: entry({
      schema: z.strictObject({
        arrivalHostileThreat: z.number().min(0).max(100),
        territory: z.tuple([z.number().min(0).max(100), z.number().min(0).max(100)]),
        densityAt1Kg: z.number().positive(),
        densityExponent: z.number().positive(),
        smallestMassKg: z.number().positive(),
        maxCount: z.number().int().positive(),
        spaceAreaKm2: z.number().positive(),
      }),
      value: {
        arrivalHostileThreat: 45,
        territory: [10, 80],
        densityAt1Kg: 200,
        densityExponent: 0.75,
        smallestMassKg: 1e-12,
        maxCount: 1_000_000_000_000_000,
        spaceAreaKm2: 1_000_000,
      },
      unit: 'amount',
      description:
        'Populations (AR-0084): the highest Threat (0–100) a hostile UL may have and still live in an arrival system (0095 L6, design rule 11); the share of its place a population holds (percent); how many individuals live per km² of that share (`densityAt1Kg` for a 1 kg species, falling with mass to the power `densityExponent`; microbes count from `smallestMassKg`), capped at `maxCount`; and the area (km²) a space-dwelling population roams.',
      source: { question: 'Q116' },
    }),
    enclaves: entry({
      schema: z.strictObject({
        count: countRange,
        powers: countRange,
        localShare: z.number().min(0).max(1),
        startingRegionRadius: z.number().positive(),
        sectorRange: z.number().positive(),
        powerStartClearance: z.number().positive(),
        powerSectors: countRange,
        localExtraSystems: countRange,
        localReach: z.number().positive(),
        clusters: countRange,
        clusterSpread: z.number().positive(),
        clusteredShare: z.number().min(0).max(1),
        nearStartShare: z.number().min(0).max(1),
        homeRichness: z.enum(['microbial', 'sparse', 'moderate', 'rich', 'teeming']),
        attempts: z.number().int().positive(),
        candidatesPerPoint: z.number().int().positive(),
        fallbackSystems: z.number().int().positive(),
      }),
      value: {
        count: [50, 80],
        powers: [4, 8],
        localShare: 0.3,
        startingRegionRadius: 250,
        sectorRange: 1000,
        powerStartClearance: 700,
        powerSectors: [1, 2],
        localExtraSystems: [0, 3],
        localReach: 60,
        clusters: [8, 14],
        clusterSpread: 400,
        clusteredShare: 0.6,
        nearStartShare: 0.35,
        homeRichness: 'moderate',
        attempts: 80,
        candidatesPerPoint: 12,
        fallbackSystems: 2000,
      },
      unit: 'amount',
      description:
        "Civilization placement (AR-0085, 0095 L1, L6): Enclaves per galaxy and Interstellar Powers among them; the Local Spacefarers' share; a starting region's radius (light-years from its center: no spacefaring territory inside); sector range (light-years: most starts should have an Enclave this near); how far a Power's home keeps from every start; sectors per Power and extra systems per Local Spacefarer, within `localReach` light-years of home; seeded clusters (count, spread in light-years, and the share of Enclaves placed around them); the share of pre-spacefaring Enclaves placed near a start; the least Biosphere Richness of a home world; the search effort (seeded points per Enclave, systems tried near each); and how many systems nearest the galaxy's center the no-Enclave fallback searches (AR-0090).",
      source: { question: 'Q116' },
    }),
    archetypes: entry({
      schema: ArchetypeTableSchema,
      value: ARCHETYPE_VALUES,
      unit: 'amount',
      description:
        'The sixteen Enclave Archetypes (0095 L2, AR-0086): weights as each Enclave type (pre-spacefaring, Local Spacefarer, Interstellar Power), World Affinities (multipliers for home-world traits), a world trait some require (Scavenger Clans need wreckage), trait ranges (percent), a technology bias, the odds of a non-interference culture and of accepting surrender, and the governments, values, faction kinds and postures each draws from (tuning/archetypes.ts).',
      source: { question: 'Q116' },
    }),
    identity: entry({
      schema: z.strictObject({
        technology: z.tuple([
          z.tuple([z.number().min(0).max(100), z.number().min(0).max(100)]),
          z.tuple([z.number().min(0).max(100), z.number().min(0).max(100)]),
          z.tuple([z.number().min(0).max(100), z.number().min(0).max(100)]),
        ]),
        cultures: z.tuple([countRange, countRange, countRange]),
        factions: z.tuple([countRange, countRange, countRange]),
        cultureJitter: z.number().min(0),
        loyalty: z.tuple([z.number().min(0).max(100), z.number().min(0).max(100)]),
        wreckageRadius: z.number().positive(),
        livingExiler: z.number().min(0).max(1),
      }),
      value: {
        technology: [
          [5, 45],
          [50, 75],
          [75, 95],
        ],
        cultures: [
          [1, 2],
          [1, 2],
          [2, 3],
        ],
        factions: [
          [1, 2],
          [2, 3],
          [3, 5],
        ],
        cultureJitter: 8,
        loyalty: [40, 95],
        wreckageRadius: 150,
        livingExiler: 0.6,
      },
      unit: 'amount',
      description:
        "Enclave identity (AR-0086), by Enclave type (pre-spacefaring, Local Spacefarer, Interstellar Power): the technology range (percent, before the archetype's bias), how many cultures and factions; how far (percent) a culture's traits stray from its Enclave's; faction loyalty (percent, lower in unstable Enclaves); how near (light-years) a ruin or anomaly must be for Scavenger Clans to arise; and the chance a Penal Colony's exiler still lives.",
      source: { question: 'Q116' },
    }),
    invariants: entry({
      schema: z.strictObject({
        hostileBelow: z.number().min(0).max(100),
        friendlyAbove: z.number().min(0).max(100),
        fallback: z.strictObject({
          toFriendly: z.tuple([z.number().min(0).max(100)]),
          toHostile: z.tuple([z.number().min(0).max(100)]),
        }),
        minUnclassified: z.number().int().min(1),
      }),
      value: {
        hostileBelow: 35,
        friendlyAbove: 65,
        fallback: { toFriendly: [70], toHostile: [25] },
        minUnclassified: 5,
      },
      unit: 'amount',
      description:
        'Life invariants (AR-0090, 0032, 0061): an Enclave whose disposition toward outsiders (percent) is below the hostile line counts as Hostile, above the friendly line as Friendly; when every Enclave of a galaxy is one of them, one Enclave takes the fallback disposition instead; and the fewest sampled Unclassified Life species for the not-one-Disposition check to apply.',
      source: { question: 'Q116' },
    }),
    bonded: entry({
      schema: z.strictObject({
        count: countRange,
        heldShare: z.number().min(0).max(1),
        startClearance: z.number().min(0),
        dangerThreat: z.number().min(0).max(100),
        hazardRadiation: z.number().positive(),
        affinity: z.tuple([z.number().min(0).max(100), z.number().min(0).max(100)]),
        attempts: z.number().int().positive(),
        candidatesPerPoint: z.number().int().positive(),
      }),
      value: {
        count: [3, 6],
        heldShare: 0.4,
        startClearance: 600,
        dangerThreat: 55,
        hazardRadiation: 4,
        affinity: [60, 95],
        attempts: 120,
        candidatesPerPoint: 16,
      },
      unit: 'amount',
      description:
        "Nutrillium-Bonded Species (0064, AR-0088): how many per galaxy; the share placed inside an Interstellar Power's sectors (the rest in dangerous places); how far (light-years) every one lies from the nearest start; what makes a place dangerous (a hostile UL's Threat, percent, or surface radiation, Earth = 1); the range of a bonded species' Nutrillium affinity (percent); and the search's attempts per Bonded Species and systems tried per point.",
      source: { question: 'Q116' },
    }),
    history: entry({
      schema: z.strictObject({
        epochYears: z.number().positive(),
        founding: z.tuple([yearRange, yearRange]),
        foundingStrength: z.number().min(0).max(100),
        boundaryMean: z.tuple([z.number().min(0).max(100), z.number().min(0).max(100)]),
        boundarySwing: z.number().min(0),
        stabilityPull: z.number().min(0),
        peakRise: yearRange,
        peakAt: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]),
        peakBand: z.number().min(0).max(0.5),
        presentFloor: z.number().min(0).max(100),
        collapseBelow: z.number().min(0).max(100),
        collapseYears: yearRange,
        collapsedStrength: z.number().min(0).max(100),
        fullTerritory: z.number().positive().max(100),
        reach: z.tuple([z.number().positive(), z.number().positive()]),
        warChance: z.number().min(0).max(1),
        warYears: yearRange,
        warStrain: z.number().min(0),
        warLoss: z.number().min(0),
        recoveryYears: z.number().positive(),
        stalemateMargin: z.number().min(0),
        warNoise: z.number().min(0),
        opinionDrift: z.number().min(0),
        warOpinion: z.number().min(0).max(100),
        splitChance: z.number().min(0).max(1),
        splitYears: yearRange,
        preSpacefaringStrength: z.number().min(0).max(1),
      }),
      value: {
        epochYears: 250,
        founding: [
          [-2500, -400],
          [-6000, -2000],
        ],
        foundingStrength: 15,
        boundaryMean: [45, 60],
        boundarySwing: 30,
        stabilityPull: 0.4,
        peakRise: [10, 35],
        peakAt: [0.3, 0.7],
        peakBand: 0.1,
        presentFloor: 40,
        collapseBelow: 20,
        collapseYears: [20, 80],
        collapsedStrength: 5,
        fullTerritory: 75,
        reach: [300, 900],
        warChance: 0.35,
        warYears: [5, 60],
        warStrain: 5,
        warLoss: 15,
        recoveryYears: 60,
        stalemateMargin: 8,
        warNoise: 15,
        opinionDrift: 20,
        warOpinion: 5,
        splitChance: 0.4,
        splitYears: [20, 150],
        preSpacefaringStrength: 0.3,
      },
      unit: 'amount',
      description:
        "Seeded history (0095 L5, 0030, AR-0087), in game years from the galaxy's start (negative in the past) and percent strength. Era Curves run in epochs: a seeded strength at each epoch boundary (a mean by type, Local Spacefarer then Interstellar Power, a swing either way and a pull toward the Enclave's stability; never below the present floor at the galaxy's start) and a peak inside each epoch (where, and how far above its boundaries, scaled by expansionism); the peak band (fraction of an epoch) counts as its peak. A boundary below the collapse line is a collapse lasting the collapse years around it. Founding: when each type took to space and its strength then. Territory: the share of its reach held grows with strength until full territory. Wars: Enclaves whose reaches (light-years, by type) touch may fight once per epoch (chance, scaled by how hostile both are); length, strain on both while fighting, the loser's loss and the years to recover, the margin under which a war ends in stalemate and the noise on the outcome; opinions drift by the drift either way and fall to the war opinion while fighting. Splits: the chance per epoch (scaled by instability) that a faction breaks away with part of its territory, and for how long. A pre-spacefaring Enclave's fixed strength is this share of its technology.",
      source: { question: 'Q116' },
    }),
  },
  lifecycle: {
    galaxyCapacity: entry({
      schema: z.number().int().min(1),
      value: 25,
      unit: 'count',
      description:
        'The most Commanders a galaxy ever takes (0007). Enrollment closes when it is reached; places freed later are never refilled.',
      source: { settled: '0007' },
    }),
    joinRateLimitMax: entry({
      schema: z.number().int().min(1),
      value: 5,
      unit: 'count',
      description:
        'How many times one account may begin an expedition (or join by code) per join window.',
      source: { question: 'Q117' },
    }),
    joinRateLimitWindow: entry({
      schema: z.number().int().min(1000),
      value: 60 * 60_000,
      unit: 'realDuration',
      description: 'The window (real milliseconds) the join limit counts over.',
      source: { question: 'Q117' },
    }),
    inviteCodeCap: entry({
      schema: z.number().int().min(1),
      value: 3,
      unit: 'count',
      description: 'How many unrevoked invite codes one Commander can hold at a time (0096 Y6).',
      source: { question: 'Q117' },
    }),
    inviteAttemptMax: entry({
      schema: z.number().int().min(1),
      value: 10,
      unit: 'count',
      description:
        'How many invite codes one IP address may try per join window, on top of the per-account join limit: guessing stays hopeless.',
      source: { question: 'Q117' },
    }),
    joinAttempts: entry({
      schema: z.number().int().min(1).max(100),
      value: 40,
      unit: 'count',
      description:
        'How many times Begin Expedition tries to place a Commander before giving up (409): enough for every racer of a full galaxy to land, in it or the next.',
      source: { engine: 'AR-0093' },
    }),
    enrollmentWindow: entry({
      schema: GameDurationSchema,
      value: gameYears(21),
      unit: 'gameDuration',
      description:
        'How long a new galaxy takes new Commanders, unless it fills first (3 real weeks, within the 2–4 weeks of 0096 Y8).',
      source: { question: 'Q117' },
    }),
    neglectGracePeriod: entry({
      schema: GameDurationSchema,
      value: gameYears(3),
      unit: 'gameDuration',
      description:
        'How long a Commander can be away before neglect decay starts (about 3 real days, 0013).',
      source: { question: 'Q117' },
    }),
    neglectDecayPace: entry({
      schema: GameDurationSchema,
      value: gameYears(2),
      unit: 'gameDuration',
      description:
        'How often an absent Commander loses a holding once the grace period is over (about every 2 real days): a week away costs about two outer holdings, never the home world.',
      source: { question: 'Q117' },
    }),
  },
  departments: {
    startingCrew: entry({
      schema: z.strictObject({
        engineering: z.number().int().min(1),
        science: z.number().int().min(1),
        medical: z.number().int().min(1),
        telemetry: z.number().int().min(1),
        admin: z.number().int().min(1),
        communications: z.number().int().min(1),
        'mining-and-refining': z.number().int().min(1),
        tactical: z.number().int().min(1),
        hunting: z.number().int().min(1),
      }),
      value: {
        engineering: 14,
        science: 12,
        medical: 8,
        telemetry: 8,
        admin: 10,
        communications: 6,
        'mining-and-refining': 14,
        tactical: 10,
        hunting: 8,
      },
      unit: 'count',
      description:
        "The default split of the vessel's 90 crew (0054) across the nine starting departments (0097 D1), before seeded variation. It must add up to 90.",
      source: { question: 'Q118' },
    }),
    startingCrewVariation: entry({
      schema: z.number().int().min(0),
      value: 2,
      unit: 'count',
      description:
        'How far seeded variation may move a starting department away from its default crew, either way (0097 D1).',
      source: { question: 'Q118' },
    }),
    startingCrewMoves: entry({
      schema: z.number().int().min(0),
      value: 4,
      unit: 'count',
      description:
        'How many seeded one-crew moves between starting departments make the variation; the total stays the same.',
      source: { question: 'Q118' },
    }),
    taskSlotsByLevel: entry({
      schema: z.tuple([
        z.number().int().min(1),
        z.number().int().min(1),
        z.number().int().min(1),
        z.number().int().min(1),
        z.number().int().min(1),
      ]),
      value: [1, 1, 2, 2, 3],
      unit: 'count',
      description:
        'Task slots a department has at each level, 1 to 5 (0055 46a, 46e): one task at a time at the start.',
      source: { question: 'Q118' },
    }),
    queueLength: entry({
      schema: z.number().int().min(1),
      value: 3,
      unit: 'count',
      description:
        'How many tasks can wait in one department queue (0055 46b: about 3); they start on their own as slots free up.',
      source: { question: 'Q118' },
    }),
    crewReference: entry({
      schema: z.number().positive(),
      value: 10,
      unit: 'count',
      description:
        'The crew at which the crew factor of a task duration is 1 (0055 46f): more crew is faster, fewer is slower.',
      source: { question: 'Q118' },
    }),
    crewExponent: entry({
      schema: z.number().positive(),
      value: 0.5,
      unit: 'amount',
      description:
        'How strongly crew changes a duration: the crew factor is (reference ÷ crew) to this power, so doubling the crew cuts the time by about 30%.',
      source: { question: 'Q118' },
    }),
    crewFactorBounds: entry({
      schema: z.tuple([z.number().positive(), z.number().positive()]),
      value: [0.6, 2],
      unit: 'multiplier',
      description:
        'The fastest and slowest the crew factor can be. With no crew the head still runs one slot at the slowest (0062 92a).',
      source: { question: 'Q118' },
    }),
    headFactorBounds: entry({
      schema: z.tuple([z.number().positive(), z.number().positive()]),
      value: [0.8, 1.25],
      unit: 'multiplier',
      description: "The bounds on a head's traits' effect on duration (a Deputy is 1).",
      source: { question: 'Q118' },
    }),
    levelFactors: entry({
      schema: z.tuple([
        z.number().positive(),
        z.number().positive(),
        z.number().positive(),
        z.number().positive(),
        z.number().positive(),
      ]),
      value: [1, 0.9, 0.8, 0.7, 0.6],
      unit: 'multiplier',
      description: 'The level factor of a task duration at department levels 1 to 5 (0055 46e).',
      source: { question: 'Q118' },
    }),
    moraleFactorBounds: entry({
      schema: z.tuple([z.number().positive(), z.number().positive()]),
      value: [0.8, 1.25],
      unit: 'multiplier',
      description:
        "The bounds on crew morale's effect on duration: favor with the Crew at 100 gives the fast bound, at 0 the slow one, at 50 neither (AR-0121).",
      source: { question: 'Q118' },
    }),
    crewTransferTime: entry({
      schema: GameDurationSchema,
      value: gameDays(3),
      unit: 'gameDuration',
      description:
        'How long crew take to move between departments (0055 46d; about 12 real minutes); while moving they count for neither.',
      source: { question: 'Q118' },
    }),
    levelRaiseTime: entry({
      schema: z.tuple([
        GameDurationSchema,
        GameDurationSchema,
        GameDurationSchema,
        GameDurationSchema,
      ]),
      value: [gameDays(10), gameDays(30), gameDays(90), gameDays(180)],
      unit: 'gameDuration',
      description:
        "The base time of Engineering's task to raise a department to levels 2, 3, 4 and 5 (0055 46e), before the duration factors: about 40 real minutes, 2 hours, 6 hours and 12 hours.",
      source: { question: 'Q118' },
    }),
    levelQuality: entry({
      schema: z.tuple([
        z.number().positive(),
        z.number().positive(),
        z.number().positive(),
        z.number().positive(),
        z.number().positive(),
      ]),
      value: [1, 1.1, 1.2, 1.3, 1.4],
      unit: 'multiplier',
      description:
        "A department's quality multiplier at levels 1 to 5 (0055 46e): how good its tasks' results are, before its head's trait. Task kinds read it (e.g. Science's survey capability, 0054).",
      source: { question: 'Q118' },
    }),
    headStartingAge: entry({
      schema: yearRange,
      value: [35, 60],
      unit: 'amount',
      description:
        "A starting department head's age range in game years (heads age 1 year per real day, 0013).",
      source: { question: 'Q118' },
    }),
    headCandidateAge: entry({
      schema: yearRange,
      value: [28, 50],
      unit: 'amount',
      description:
        "A crew candidate's age range in game years when a vacancy names them (0055 46c): younger than most starting heads.",
      source: { question: 'Q118' },
    }),
    headTraitStrength: entry({
      schema: z.number().min(0).max(0.2),
      value: 0.15,
      unit: 'fraction',
      description:
        "How far a head's trait moves its axes: the benefit is this much better (e.g. 15% faster), the drawback this much worse. At most 0.2 so the speed effect stays inside the head factor's bounds.",
      source: { question: 'Q118' },
    }),
    headDeathOdds: entry({
      schema: z.strictObject({
        atAge: z.number().min(0),
        perYear: z.number().min(0).max(1),
        doublingYears: z.number().positive(),
      }),
      value: { atAge: 40, perYear: 0.004, doublingYears: 8 },
      unit: 'fraction',
      description:
        "A head's odds of dying in a game year: `perYear` at `atAge`, doubling every `doublingYears` (0.4% at 40, about 1.6% at 56, 6.4% at 72).",
      source: { question: 'Q118' },
    }),
    headRetirement: entry({
      schema: z.strictObject({
        fromAge: z.number().min(0),
        perYear: z.number().min(0).max(1),
        risePerYear: z.number().min(0).max(1),
        byAge: z.number().min(0),
      }),
      value: { fromAge: 60, perYear: 0.1, risePerYear: 0.05, byAge: 75 },
      unit: 'fraction',
      description:
        "A head's odds of retiring in a game year: none before `fromAge`, then `perYear`, rising by `risePerYear` each year; every head still serving retires by `byAge`.",
      source: { question: 'Q118' },
    }),
  },
  // Milestone requirements (AR-0110): the amounts of 0098 M2, settled (Q96). Changing one needs a new
  // decision. Keyed by milestone number; `milestones/ladder.ts` builds the criteria from them.
  milestones: {
    corePopulation: entry({
      schema: z.record(z.string().regex(/^\d+$/), z.number().int().positive()),
      value: {
        5: 500,
        7: 1500,
        8: 3000,
        12: 12_000,
        15: 40_000,
        18: 100_000,
        19: 180_000,
        20: 280_000,
        21: 400_000,
      },
      unit: 'count',
      description:
        'The population (awake people, not cryo) a milestone needs as part of its core requirement, by milestone number.',
      source: { settled: '0098' },
    }),
    coreHoldings: entry({
      schema: z.record(z.string().regex(/^\d+$/), z.number().int().positive()),
      value: { 6: 1 },
      unit: 'count',
      description:
        'The holdings a core requirement needs, by milestone number (Outpost: the first).',
      source: { settled: '0098' },
    }),
    coreHomeWorldStructures: entry({
      schema: z.record(
        z.string().regex(/^\d+$/),
        z.strictObject({
          count: z.number().int().positive(),
          markII: z.number().int().min(0),
        }),
      ),
      value: { 8: { count: 20, markII: 0 }, 9: { count: 40, markII: 3 } },
      unit: 'count',
      description:
        'The structures on the home world a core requirement needs, and how many of them at Mark II or better, by milestone number.',
      source: { settled: '0098' },
    }),
    coreSystemsWithHoldings: entry({
      schema: z.record(z.string().regex(/^\d+$/), z.number().int().positive()),
      value: { 10: 2, 11: 3, 12: 4, 13: 6, 15: 10 },
      unit: 'count',
      description:
        'The systems with holdings a core requirement needs, by milestone number. The home system counts, so "a holding in another system" (Interstellar Colony) is 2.',
      source: { settled: '0098' },
    }),
    coreSystemsInOneSector: entry({
      schema: z.record(z.string().regex(/^\d+$/), z.number().int().positive()),
      value: { 14: 6 },
      unit: 'count',
      description:
        'The systems with holdings in a single sector a core requirement needs, by milestone number (Sector Presence).',
      source: { settled: '0098' },
    }),
    coreSectorsWithHoldings: entry({
      schema: z.record(z.string().regex(/^\d+$/), z.number().int().positive()),
      value: { 16: 3, 18: 5, 19: 7, 20: 9, 21: 12 },
      unit: 'count',
      description:
        'The sectors with holdings a core requirement needs, by milestone number. The home sector counts.',
      source: { settled: '0098' },
    }),
    coreFarthestHolding: entry({
      schema: z.record(z.string().regex(/^\d+$/), z.number().positive()),
      value: { 17: 3000 },
      unit: 'distance',
      description:
        'How far from the capital (light years) a holding must be for a core requirement, by milestone number (Galactic Presence).',
      source: { settled: '0098' },
    }),
    paths: entry({
      schema: z
        .array(
          z.strictObject({
            milestone: z.number().int().min(6).max(21),
            /** Expansion: holdings. */
            holdings: z.number().int().positive(),
            /** Development: structures (Mark II counts 2, Mark III 3) and departments at a level. */
            structures: z.number().int().positive(),
            departments: z.number().int().positive(),
            departmentLevel: z.number().int().min(2).max(5),
            /** Influence: Influence Partners, and how many must be Interstellar Powers (at Allied). */
            partners: z.number().int().positive(),
            interstellarPowers: z.number().int().min(0),
            interstellarPowersAllied: z.boolean(),
          }),
        )
        .length(16),
      value: [
        {
          milestone: 6,
          holdings: 2,
          structures: 15,
          departments: 3,
          departmentLevel: 2,
          partners: 1,
          interstellarPowers: 0,
          interstellarPowersAllied: false,
        },
        {
          milestone: 7,
          holdings: 3,
          structures: 25,
          departments: 5,
          departmentLevel: 2,
          partners: 2,
          interstellarPowers: 0,
          interstellarPowersAllied: false,
        },
        {
          milestone: 8,
          holdings: 4,
          structures: 40,
          departments: 3,
          departmentLevel: 3,
          partners: 3,
          interstellarPowers: 0,
          interstellarPowersAllied: false,
        },
        {
          milestone: 9,
          holdings: 5,
          structures: 55,
          departments: 6,
          departmentLevel: 3,
          partners: 3,
          interstellarPowers: 0,
          interstellarPowersAllied: false,
        },
        {
          milestone: 10,
          holdings: 6,
          structures: 70,
          departments: 8,
          departmentLevel: 3,
          partners: 4,
          interstellarPowers: 0,
          interstellarPowersAllied: false,
        },
        {
          milestone: 11,
          holdings: 8,
          structures: 90,
          // 0125: level 4 unlocks at 11 itself, so 0098's "3 at level 4" could never be met.
          departments: 10,
          departmentLevel: 3,
          partners: 5,
          interstellarPowers: 0,
          interstellarPowersAllied: false,
        },
        {
          milestone: 12,
          holdings: 10,
          structures: 110,
          departments: 5,
          departmentLevel: 4,
          partners: 6,
          interstellarPowers: 0,
          interstellarPowersAllied: false,
        },
        {
          milestone: 13,
          holdings: 13,
          structures: 135,
          departments: 8,
          departmentLevel: 4,
          partners: 7,
          interstellarPowers: 0,
          interstellarPowersAllied: false,
        },
        {
          milestone: 14,
          holdings: 16,
          structures: 160,
          departments: 10,
          departmentLevel: 4,
          partners: 8,
          interstellarPowers: 0,
          interstellarPowersAllied: false,
        },
        {
          milestone: 15,
          holdings: 20,
          structures: 200,
          departments: 12,
          departmentLevel: 4,
          partners: 9,
          interstellarPowers: 1,
          interstellarPowersAllied: false,
        },
        {
          milestone: 16,
          holdings: 25,
          structures: 250,
          departments: 3,
          departmentLevel: 5,
          partners: 10,
          interstellarPowers: 1,
          interstellarPowersAllied: false,
        },
        {
          milestone: 17,
          holdings: 30,
          structures: 300,
          departments: 5,
          departmentLevel: 5,
          partners: 12,
          interstellarPowers: 2,
          interstellarPowersAllied: false,
        },
        {
          milestone: 18,
          holdings: 38,
          structures: 370,
          departments: 8,
          departmentLevel: 5,
          partners: 14,
          interstellarPowers: 2,
          interstellarPowersAllied: true,
        },
        {
          milestone: 19,
          holdings: 46,
          structures: 450,
          departments: 10,
          departmentLevel: 5,
          partners: 16,
          interstellarPowers: 3,
          interstellarPowersAllied: false,
        },
        {
          milestone: 20,
          holdings: 55,
          structures: 540,
          departments: 12,
          departmentLevel: 5,
          partners: 18,
          interstellarPowers: 3,
          interstellarPowersAllied: true,
        },
        {
          milestone: 21,
          holdings: 65,
          structures: 650,
          departments: 12,
          departmentLevel: 5,
          partners: 20,
          interstellarPowers: 4,
          interstellarPowersAllied: true,
        },
      ],
      unit: 'count',
      description:
        'The path requirements of milestones 6–21 (meet any 2 of 3): Expansion holdings; Development structures and departments at a level; Influence partners, some of them Interstellar Powers (at Allied where set). Milestone 11’s Development path is amended by 0125.',
      source: { settled: '0098' },
    }),
    surveyCapability: entry({
      schema: z
        .array(z.number().int().min(2).max(21))
        .min(1)
        .refine((a) => a.every((n, i) => i === 0 || n > (a[i - 1] as number)), 'In order.'),
      value: [2, 6, 10, 17],
      unit: 'count',
      description:
        "The milestones at which survey capability rises a tier from milestones alone (tier 2, 3, …; everyone starts at tier 1). Science's level adds to it (E13).",
      source: { question: 'Q105' },
    }),
    muchWeakerGap: entry({
      schema: z.number().int().min(1).max(20),
      value: 3,
      unit: 'count',
      description:
        'How many milestones below the attacker a defender must be to count as "much weaker" in combat (0066 49g, 0059).',
      source: { question: 'Q90' },
    }),
  },
  surveying: {
    sweepTime: entry({
      schema: z.number().int().min(60_000),
      value: 60 * 60_000,
      unit: 'realDuration',
      description:
        "A System Sweep's base time (real milliseconds), before the department factors (0100 S2: about an hour).",
      source: { question: 'Q105' },
    }),
    smallBodyOdds: entry({
      schema: z.tuple([
        z.number().min(0).max(1),
        z.number().min(0).max(1),
        z.number().min(0).max(1),
        z.number().min(0).max(1),
        z.number().min(0).max(1),
      ]),
      value: [0.35, 0.45, 0.55, 0.65, 0.75],
      unit: 'fraction',
      description:
        'The chance a System Sweep finds each small body not yet found, at Telemetry levels 1 to 5 (0100 S2). A sweep that finds none finds the next one in its seeded order.',
      source: { question: 'Q105' },
    }),
    surveyHours: entry({
      schema: z.tuple([range, range, range]),
      value: [
        [1, 2],
        [4, 6],
        [8, 12],
      ],
      unit: 'count',
      description:
        'Real hours for an orbital scan, a detailed survey and a ground survey (0054 8b–8d): the smallest bodies take the low end, the largest the high end, before the department factors.',
      source: { question: 'Q105' },
    }),
    surveySizeRange: entry({
      schema: range,
      value: [0.05, 12],
      unit: 'distance',
      description:
        'The body radii (Earth radii) that take the shortest and the longest survey times; sizes between scale by their logarithm.',
      source: { question: 'Q105' },
    }),
    scienceCapabilityBonus: entry({
      schema: z.tuple([
        z.number().int().min(0),
        z.number().int().min(0),
        z.number().int().min(0),
        z.number().int().min(0),
        z.number().int().min(0),
      ]),
      value: [0, 0, 1, 1, 2],
      unit: 'count',
      description:
        "The survey capability tiers Science's level adds at levels 1 to 5, on top of the tier from milestones (0054 8g, 0100 S3).",
      source: { question: 'Q105' },
    }),
    scanBoard: entry({
      schema: z.strictObject({
        columns: z.number().int().min(2),
        rows: z.number().int().min(2),
        coveredVeins: z.number().int().min(1),
        minimumVeinStrength: z.number().min(0).max(100),
        veinSize: z.strictObject({ length: range, width: range }),
        hiddenSources: z.strictObject({
          slots: z.number().int().min(0),
          chance: z.number().min(0).max(1),
          strength: range,
          size: z.strictObject({ length: range, width: range }),
          seamShare: range,
          traceAmount: range,
        }),
        lifeHotspots: z.number().int().min(0),
      }),
      value: {
        columns: 12,
        rows: 8,
        coveredVeins: 3,
        minimumVeinStrength: 25,
        veinSize: { length: [1.5, 3.5], width: [0.8, 1.6] },
        hiddenSources: {
          slots: 2,
          chance: 0.35,
          strength: [15, 35],
          size: { length: [0.7, 1.3], width: [0.6, 1] },
          seamShare: [0.1, 0.3],
          traceAmount: [20, 200],
        },
        lifeHotspots: 2,
      },
      unit: 'count',
      description:
        "The scan board (0078 98a): a grid of plots (columns × rows) until plots arrive (E21); the region deposits the puzzle covers (the largest), their weakest signal at the core (the largest reads 100) and their size in plots along and across their direction; each body's chances of hidden sources the baseline misses (hidden seams, small rare deposits, anomalies), their strength and size, a hidden seam's share of the metal deposit it extends and a small rare deposit's amount (kg); and the life hotspots on a world with surface life.",
      source: { question: 'Q105' },
    }),
    scanBudget: entry({
      schema: z.strictObject({
        min: z.number().int().min(1),
        max: z.number().int().min(1),
        perVein: z.number().int().min(2),
        extra: z.number().int().min(0),
      }),
      value: { min: 5, max: 8, perVein: 2, extra: 2 },
      unit: 'count',
      description:
        'Scan points each survey level (detailed, ground) grants on a body (0078 98a: about 5–8): `perVein` per covered vein plus `extra`, within min and max. `perVein` is at least 2, a scan and a Core Sample, so the budget always suffices (0100 S4).',
      source: { question: 'Q105' },
    }),
    coreSample: entry({
      schema: z.strictObject({
        coreZone: z.number().positive(),
        edgeZone: z.number().positive(),
        minutes: range,
      }),
      value: { coreZone: 0.5, edgeZone: 2, minutes: [30, 60] },
      unit: 'count',
      description:
        "A Core Sample (0100 S4): how close to a deposit's core it must strike to hit the core, and to strike the vein's edge (in the deposit's own length and width: 1 is one length along it or one width across), and its real minutes, the smallest bodies the low end, before the department factors.",
      source: { question: 'Q105' },
    }),
    signatureProfile: entry({
      schema: z.strictObject({
        firstHit: z.number().gt(0).max(1),
        perLaterHit: z.number().gt(0).max(1),
        maxHits: z.number().int().min(1),
      }),
      value: { firstHit: 0.8, perLaterHit: 0.9, maxHits: 5 },
      unit: 'multiplier',
      description:
        "A Signature Profile (0100 S5): what it keeps of a band's scan noise on its world type after its first Core Sample hit, what each later hit keeps of that, and the hits that count (the cap).",
      source: { question: 'Q105' },
    }),
    scanNoise: entry({
      schema: z.strictObject({
        base: z.number().min(0),
        perTelemetryLevel: z.number().gt(0).max(1),
      }),
      value: { base: 10, perTelemetryLevel: 0.85 },
      unit: 'amount',
      description:
        "The spread of a scan reading's noise (the strongest vein reads 100 at its core) at Telemetry level 1, and what each further level keeps of it.",
      source: { question: 'Q105' },
    }),
    scanMinutes: entry({
      schema: range,
      value: [15, 30],
      unit: 'count',
      description:
        'Real minutes for a scan point (0078 98a: ~15–30), the smallest bodies the low end and the largest the high end, before the department factors.',
      source: { question: 'Q105' },
    }),
    findChances: entry({
      schema: z.strictObject({
        derelictSigns: z.number().min(0).max(1),
        salvage: z.number().min(0).max(1),
        ulAttack: z.number().min(0).max(1),
      }),
      value: { derelictSigns: 0.3, salvage: 0.1, ulAttack: 0.25 },
      unit: 'fraction',
      description:
        "The chance of a survey find, once per Commander, body and level (0054 8h, 0100 S9): signs of the derelict on an orbital scan in the Commander's arrival system; salvage on a detailed survey of a body without a ruin (a ruin's body always has salvage); Unclassified Life attacking a ground survey's landing party on a body with surface life. An anomaly site is always seen by one seeded body's orbital scan.",
      source: { question: 'Q105' },
    }),
    estimateSpread: entry({
      schema: z.strictObject({
        detailed: z.number().gt(1),
        ground: z.number().gt(1),
        narrowingPerTier: z.number().gt(0).lt(1),
      }),
      value: { detailed: 3, ground: 1.25, narrowingPerTier: 0.75 },
      unit: 'multiplier',
      description:
        "An estimate's spread (high ÷ low) after a detailed and a ground survey at capability tier 1, and how much of the part above 1 each further tier keeps (0100 S3). Ranges are rounded outward to two significant figures.",
      source: { question: 'Q105' },
    }),
  },
  nutrillium: {
    halfLives: entry({
      schema: z.strictObject({
        'nt-1': GameDurationSchema,
        'nt-2': GameDurationSchema,
        'nt-3': GameDurationSchema,
        'nt-4': GameDurationSchema,
        'nt-6': GameDurationSchema,
      }),
      value: {
        'nt-1': gameDays(30),
        'nt-2': gameDays(60),
        'nt-3': gameDays(120),
        'nt-4': gameDays(240),
        'nt-6': gameYears(1),
      },
      unit: 'gameDuration',
      description:
        'How long it takes half of an unstable behavior held outside containment to decay (0102 N2: fastest at the bottom of the ladder). Contained stock keeps; NT-5 and NT-7 to NT-9 never decay.',
      source: { question: 'Q119' },
    }),
    containmentCapacity: entry({
      schema: z.number().min(0),
      value: 5,
      unit: 'amount',
      description:
        "The vessel's containment for unstable behaviors (NT-1 to NT-6), in kg (0060 40d). Structures (E21) and Anchor lining (AR-0147) add more.",
      source: { question: 'Q91' },
    }),
    incidents: entry({
      schema: z.strictObject({
        interval: z.tuple([GameDurationSchema, GameDurationSchema]),
        minimum: z.number().positive(),
        lostShare: shareRange,
        injuryChance: z.number().min(0).max(1),
        maxInjuries: z.number().int().min(1),
        proneness: z.strictObject({
          'nt-1': weight,
          'nt-2': weight,
          'nt-3': weight,
          'nt-4': weight,
          'nt-5': weight,
          'nt-6': weight,
        }),
      }),
      value: {
        interval: [gameDays(60), gameDays(180)],
        minimum: 0.1,
        lostShare: [0.2, 0.5],
        injuryChance: 0.3,
        maxInjuries: 2,
        proneness: { 'nt-1': 3, 'nt-2': 2, 'nt-3': 1, 'nt-4': 1, 'nt-5': 2, 'nt-6': 1 },
      },
      unit: 'amount',
      description:
        "Incidents while unstable behaviors sit beyond containment (0060 40d, 0102 N2): the time between them (game time, about 4 to 12 real hours), the least of a behavior beyond containment that risks one (kg), the share of one behavior's uncontained stock each loses, the chance of injuries and their most, and how prone each behavior is (Flash the most). Never anything catastrophic: contained stock and NT-7 to NT-9 are never touched.",
      source: { question: 'Q91' },
    }),
    smallest: entry({
      schema: z.number().positive(),
      value: 0.001,
      unit: 'amount',
      description:
        'The smallest amount of a behavior tracked, in kg (a gram): uncontained stock decayed below it is gone.',
      source: { engine: 'AR-0146' },
    }),
    boosts: entry({
      schema: z.strictObject({
        'flash-blasting-charge': boost,
        'flash-flare': boost,
        'flash-celebration': boost,
        'static-surge-cell': boost,
        'static-emp-charge': boost,
        'bloom-fertilizer': boost,
        'bloom-field-medicine': boost,
        'bloom-culture-accelerant': boost,
        'echo-scan-tuning': boost,
        'echo-probe-tuning': boost,
        'anchor-lining': boost,
        'anchor-stabilizer': boost,
        'anchor-upkeep': boost,
      }),
      value: {
        'flash-blasting-charge': { kg: 0.2, effect: 0.1, risk: 0.05 },
        'flash-flare': { kg: 0.1, effect: 1, risk: 0.05 },
        'flash-celebration': { kg: 0.5, effect: 0.02, risk: 0.05 },
        'static-surge-cell': { kg: 0.2, effect: 0.5, risk: 0.05 },
        'static-emp-charge': { kg: 0.3, effect: 0.5, risk: 0.05 },
        'bloom-fertilizer': { kg: 0.2, effect: 0.15, risk: 0.1 },
        'bloom-field-medicine': { kg: 0.1, effect: 0.5, risk: 0.05 },
        'bloom-culture-accelerant': { kg: 0.1, effect: 0.5, risk: 0.1 },
        'echo-scan-tuning': { kg: 0.1, effect: 0.6, risk: 0 },
        'echo-probe-tuning': { kg: 0.1, effect: 0.5, risk: 0 },
        'anchor-lining': { kg: 0.5, effect: 2, risk: 0 },
        'anchor-stabilizer': { kg: 0.2, effect: 0.5, risk: 0 },
        'anchor-upkeep': { kg: 0.1, effect: 1, risk: 0 },
      },
      unit: 'amount',
      description:
        "Each consumable boost (0102 N1, AR-0147): the NT it uses (kg), the size of its effect in its system's terms (a multiplier on time or noise, a share of yield or Prosperity, containment in kg for a lining, beacon range stages for a flare) and the chance of its catch where it has one (incident, discharge, crop flaw, side effect). Scan Tuning multiplies exotic-band noise; a lining adds its capacity.",
      source: { question: 'Q119' },
    }),
    lining: entry({
      schema: z.strictObject({ time: GameDurationSchema, lifetime: GameDurationSchema }),
      value: { time: gameDays(10), lifetime: gameYears(3) },
      unit: 'gameDuration',
      description:
        'Containment Lining (AR-0147): how long Engineering takes to line containment with Anchor (game time, about 40 real minutes), and how long the lining lasts before it wears out (about 3 real days; Anchor slowly loses strength, 0102 N2).',
      source: { question: 'Q119' },
    }),
    starting: entry({
      schema: z.strictObject({ 'nt-8': range, 'nt-9': range }),
      value: { 'nt-8': [20, 30], 'nt-9': [1, 3] },
      unit: 'amount',
      description:
        "The vessel's starting NT-8 and NT-9, in kg, rolled from the seed to two decimals (travel.md, 0036). NT-7 arrives with cryostasis (AR-0163, AR-0165).",
      source: { settled: '0036' },
    }),
  },
  travel: {
    nt8Table: entry({
      schema: z.array(z.tuple([z.number().positive(), z.number().positive()])).min(1),
      value: [
        [0.01, 0.5],
        [1, 1],
        [5, 2],
        [15, 4],
        [40, 8],
        [100, 20],
      ],
      unit: 'amount',
      description:
        "NT-8 per in-system trip (travel.md, A.R.I. Standard Navigation): each row is a trip distance in AU it's shorter than and the kg it costs. Longer trips than the last row cost its price.",
      source: { settled: '0017' },
    }),
    nt8Speed: entry({
      schema: z.strictObject({ perAu: GameDurationSchema, underWay: GameDurationSchema }),
      value: { perAu: gameMinutes(11), underWay: gameMinutes(15) },
      unit: 'gameDuration',
      description:
        'How long an NT-8 trip takes (travel.md): 15 game minutes getting under way (AR-0404), then 1 AU every 11 game minutes (about 75% of light speed). Most trips take 0.5–2 game hours; one across a system is a minute or two of real time.',
      source: { question: 'Q97' },
    }),
    thrusters: entry({
      schema: z.strictObject({
        perAu: GameDurationSchema,
        least: GameDurationSchema,
        most: GameDurationSchema,
      }),
      value: { perAu: gameDays(60), least: gameDays(30), most: gameYears(3) },
      unit: 'gameDuration',
      description:
        'How long a Conventional Thrusters trip takes, with no NT-8 (0062 92c): game days per AU (about 4 real hours per AU), at least about 2 real hours and at most 3 real days, so about 1–3 real days across a system.',
      source: { question: 'Q97' },
    }),
  },
  jumpDrive: {
    stageRanges: entry({
      schema: z.tuple([
        z.number().positive(),
        z.number().positive(),
        z.number().positive(),
        z.number().positive(),
      ]),
      value: [15, 50, 250, 1000],
      unit: 'distance',
      description:
        'The jump drive’s maximum jump at stages 1 to 4, in light-years (0056 38f). Stage 1 matches the generator’s stage-one range.',
      source: { settled: '0056' },
    }),
    upgrades: entry({
      schema: z.strictObject({ '2': upgrade, '3': upgrade, '4': upgrade }),
      value: {
        '2': {
          engineeringLevel: 2,
          time: gameYears(1),
          materials: { 'cobalt-ore': 40, 'nickel-ore': 80 },
        },
        '3': {
          engineeringLevel: 3,
          time: gameYears(2),
          materials: { 'platinum-group-ore': 30, 'rare-earth-ore': 50 },
        },
        '4': {
          engineeringLevel: 4,
          time: gameYears(3),
          materials: { zephyrium: 20, hadalite: 20 },
        },
      },
      unit: 'amount',
      description:
        'What each jump drive stage needs (0056 38f): the Engineering level, the upgrade’s base time (about 1, 2 and 3 real days) and the materials in kg, rarer at each stage and invented for stage 4 (Zephyrium, Hadalite; 0074). The milestones are in the ladder (5, 10, 15). The materials are taken once the materials catalog exists (AR-0154, E15).',
      source: { question: 'Q99' },
    }),
  },
  jumps: {
    nt9Table: entry({
      schema: z.array(z.tuple([z.number().positive(), z.number().positive()])).min(1),
      value: [
        [5, 0.5],
        [15, 1],
        [30, 2],
        [50, 4],
        [100, 8],
        [250, 20],
        [500, 50],
        [1000, 125],
      ],
      unit: 'amount',
      description:
        'NT-9 per jump (travel.md, A.R.I. Standard Navigation): each row is a jump distance in light-years it is at most and the kg it costs. Jumps under a light-year cost the first row.',
      source: { settled: '0017' },
    }),
    time: entry({
      schema: z.strictObject({
        least: z.number().positive(),
        most: z.number().positive(),
        farthest: z.number().positive(),
      }),
      value: { least: 60_000, most: 180_000, farthest: 1000 },
      unit: 'realDuration',
      description:
        'How long a jump takes (0101): 1–3 real minutes (in real ms), rising with the log of the distance up to `farthest` light-years; the cost is NT-9, not waiting.',
      source: { question: 'Q97' },
    }),
  },
  residualOre: {
    floor: entry({
      schema: z.number().positive(),
      value: 200,
      unit: 'amount',
      description:
        'The residual Nutrillium ore every system holds (0022, 0062 92d), in kg: enough for one 0.5 kg jump through A.R.I.’s crude protocol, with a margin. Taken ore regrows to it.',
      source: { question: 'Q103' },
    }),
    regrowth: entry({
      schema: GameDurationSchema,
      value: gameMonths(18),
      unit: 'gameDuration',
      description:
        'How long residual ore takes to regrow from nothing to its floor (0062 92d: about 1–2 real days); partial amounts regrow in proportion.',
      source: { question: 'Q103' },
    }),
    crude: entry({
      schema: z.strictObject({
        orePerJump: z.number().positive(),
        jumpNt9: z.number().positive(),
        least: z.number().positive(),
      }),
      value: { orePerJump: 180, jumpNt9: 0.5, least: 1 },
      unit: 'amount',
      description:
        'A.R.I.’s crude NT-9 protocol on residual-grade ore (0060, 0062 92d): a batch takes up to `orePerJump` kg of ore and yields NT-9 in proportion, `jumpNt9` kg for a full batch (one short jump). Less than `least` kg of ore left, and there is nothing to refine.',
      source: { question: 'Q103' },
    }),
    batchTime: entry({
      schema: GameDurationSchema,
      value: gameYears(1),
      unit: 'gameDuration',
      description:
        'How long one batch of residual ore takes through the crude protocol, before crew, heads and morale (about a real day: the cost of stranding is time, 0022).',
      source: { question: 'Q103' },
    }),
  },
  materials: {
    cargoCapacity: entry({
      schema: z.tuple([z.number().positive(), z.number().positive()]),
      value: [2000, 5000],
      unit: 'amount',
      description:
        "How much the vessel's cargo hold carries, in kg, at cargo tiers 1 and 2 (0038 67h: kept light; milestone 2 brings more cargo, 0066). NT isn't cargo: it's held in containment.",
      source: { question: 'Q99' },
    }),
  },
  mining: {
    batch: entry({
      schema: z.strictObject({
        common: z.number().positive(),
        uncommon: z.number().positive(),
        rare: z.number().positive(),
        'very-rare': z.number().positive(),
      }),
      value: { common: 120, uncommon: 60, rare: 20, 'very-rare': 6 },
      unit: 'amount',
      description:
        "One mining batch's base yield in kg, by the material's rarity (Nutrillium ore and other varying materials mine like Uncommon ones), before Richness, the department's level, the best plot, a Blasting Charge and the extraction policy.",
      source: { question: 'Q103' },
    }),
    batchTime: entry({
      schema: GameDurationSchema,
      value: gameDays(30),
      unit: 'gameDuration',
      description:
        "A mining batch's base time, before crew, heads and morale (about 2 real hours).",
      source: { question: 'Q103' },
    }),
    perLevel: entry({
      schema: z.number().min(0),
      value: 0.2,
      unit: 'fraction',
      description: 'Extra yield per Mining and Refining level above 1.',
      source: { question: 'Q103' },
    }),
    bestPlot: entry({
      schema: z.number().min(1),
      value: 1.25,
      unit: 'multiplier',
      description:
        "Yield once a Core Sample has struck the deposit's core and found its best plot (AR-0139, 0100 S4).",
      source: { question: 'Q103' },
    }),
    blastingCharge: entry({
      schema: z.strictObject({ nt1: z.number().positive(), bonus: z.number().min(1) }),
      value: { nt1: 0.05, bonus: 1.25 },
      unit: 'amount',
      description:
        'A Blasting Charge (Flash, AR-0147): the kg of NT-1 it uses and the yield it multiplies.',
      source: { question: 'Q103' },
    }),
    strip: entry({
      schema: z.number().min(1),
      value: 1.5,
      unit: 'multiplier',
      description:
        "Strip mining's yield per batch (0073 75c: more now, slower recovery). It works the face down to nothing.",
      source: { question: 'Q103' },
    }),
    sustainableShare: entry({
      schema: z.number().min(0).max(1),
      value: 0.5,
      unit: 'fraction',
      description:
        'The share of the accessible face sustainable mining leaves, so the deposit recovers fast (0073 75c).',
      source: { question: 'Q103' },
    }),
  },
  regrowth: {
    fullTime: entry({
      schema: z.strictObject({
        common: GameDurationSchema,
        uncommon: GameDurationSchema,
        rare: GameDurationSchema,
        'very-rare': GameDurationSchema,
      }),
      value: {
        common: gameMonths(18),
        uncommon: gameYears(4),
        rare: gameYears(10.5),
        'very-rare': gameYears(31.5),
      },
      unit: 'gameDuration',
      description:
        'How long an accessible face takes to regrow from bare to full (99%), by rarity (0073 75d: about 1.5, 4, 10.5 and 31.5 real days, the middle of each range). Nutrillium ore and other varying materials regrow like Uncommon ones. Category adjusts it (byCategory, invented).',
      source: { question: 'Q103' },
    }),
    byCategory: entry({
      schema: z.strictObject({
        volatiles: z.number().positive(),
        minerals: z.number().positive(),
        biological: z.number().positive(),
        nutrillium: z.number().positive(),
      }),
      value: { volatiles: 0.6, minerals: 1.25, biological: 1, nutrillium: 1 },
      unit: 'multiplier',
      description:
        'Full regrowth time by category (0073 75a, 75d): volatiles replenish faster, minerals expose new face slower (hydrocarbons and regolith count as minerals), living things grow, and Nutrillium ore regrows for reasons nobody knows.',
      source: { question: 'Q103' },
    }),
    invented: entry({
      schema: z.strictObject({
        lumenite: z.number().positive(),
        hadalite: z.number().positive(),
        nullstone: z.number().positive(),
        'phase-ice': z.number().positive(),
        zephyrium: z.number().positive(),
        ferasilk: z.number().positive(),
        'solace-lichen': z.number().positive(),
      }),
      value: {
        lumenite: 1,
        hadalite: 1.5,
        nullstone: 1.5,
        'phase-ice': 1,
        zephyrium: 0.4,
        ferasilk: 1,
        'solace-lichen': 1,
      },
      unit: 'multiplier',
      description:
        'Full regrowth time for the invented materials, each by its own physics (0073 75a): Lumenite recharges under starlight, Zephyrium forms fast in storms, Hadalite and Nullstone form under extreme conditions (very slow). Relic Alloy never returns.',
      source: { question: 'Q103' },
    }),
    seed: entry({
      schema: z.strictObject({
        default: z.number().positive().max(1),
        biological: z.number().positive().max(1),
      }),
      value: { default: 0.02, biological: 0.005 },
      unit: 'fraction',
      description:
        'The share of a full face a stripped-bare face regrows from: regrowth is slowest bare and fastest partly full (0073 75c), and living things harvested too hard take longest to recover.',
      source: { question: 'Q103' },
    }),
    floorTime: entry({
      schema: GameDurationSchema,
      value: gameYears(1),
      unit: 'gameDuration',
      description:
        "How long an arrival system's guaranteed deposit takes to regrow from bare to its Regrowth Floor (0073 75h; about a real day). The floor is the material's arrival guarantee, or the whole face if smaller.",
      source: { question: 'Q103' },
    }),
  },
  refining: {
    landscape: entry({
      schema: z.strictObject({
        peaks: z.strictObject({
          'nt-7': z.number().int().min(1).max(4),
          'nt-8': z.number().int().min(1).max(4),
          'nt-9': z.number().int().min(1).max(4),
        }),
        width: z.strictObject({
          'nt-7': z.number().positive(),
          'nt-8': z.number().positive(),
          'nt-9': z.number().positive(),
          unstable: z.number().positive(),
        }),
        background: z.number().min(0),
        edgeBackground: z.number().min(0),
        dirtySpill: z.number().min(0),
        cleanBackground: z.number().min(0).max(1),
        peakThreshold: z.number().min(0).max(1),
        offPeak: z.number().min(0).max(1),
        efficiency: z.strictObject({
          'high-yield': z.number().positive(),
          fast: z.number().positive(),
          clean: z.number().positive(),
          dirty: z.number().positive(),
        }),
        timeFactor: z.strictObject({
          'high-yield': z.number().positive(),
          fast: z.number().positive(),
          clean: z.number().positive(),
          dirty: z.number().positive(),
        }),
        orePer: z.strictObject({
          'nt-7': z.number().positive(),
          'nt-8': z.number().positive(),
          'nt-9': z.number().positive(),
          unstable: z.number().positive(),
        }),
      }),
      value: {
        peaks: { 'nt-7': 3, 'nt-8': 3, 'nt-9': 2 },
        width: { 'nt-7': 1.6, 'nt-8': 1.6, 'nt-9': 0.6, unstable: 1 },
        background: 0.02,
        edgeBackground: 0.05,
        dirtySpill: 0.5,
        cleanBackground: 0.25,
        peakThreshold: 0.5,
        offPeak: 0.2,
        efficiency: { 'high-yield': 1.15, fast: 0.75, clean: 1, dirty: 1.05 },
        timeFactor: { 'high-yield': 1.4, fast: 0.6, clean: 1, dirty: 1 },
        orePer: { 'nt-7': 4, 'nt-8': 8, 'nt-9': 32, unstable: 4 },
      },
      unit: 'amount',
      description:
        "The refining landscape's shape (0060 40a, R1): peaks per stable behavior (each a different variant), how far each reaches in steps (broad NT-7 and NT-8, narrow NT-9; the unstable behaviors sit at the edges, one each), the background every behavior gets (more for unstable ones at edge settings), how much a dirty peak spills into its byproduct, how a clean peak quiets the background, how strong a peak must be to set the run's variant, how well off-peak settings convert, each variant's ore efficiency and time, and kg of standard ore per kg at a peak before its spectrum share (so a good Process takes about 5, 10 and 40 kg per kg of NT-7, NT-8 and NT-9, 0060 40b).",
      source: { question: 'Q91' },
    }),
    gradeOre: entry({
      schema: z.strictObject({
        residual: z.number().positive(),
        poor: z.number().positive(),
        standard: z.number().positive(),
        rich: z.number().positive(),
      }),
      value: { residual: 3, poor: 1.5, standard: 1, rich: 0.75 },
      unit: 'multiplier',
      description:
        'How much ore a grade needs compared with standard (0060 40c: residual is about 3×). Grade changes only how much ore is needed (R6).',
      source: { question: 'Q91' },
    }),
    testBatch: entry({
      schema: z.strictObject({
        time: GameDurationSchema,
        history: z.number().int().positive(),
        trace: z.number().min(0).max(1),
      }),
      value: { time: gameDays(7.5), history: 20, trace: 0.04 },
      unit: 'gameDuration',
      description:
        'A test batch (0060 R4, R5): how long one takes before department factors (7.5 game days, about 30 real minutes; canon says 20–40), how many recent batches the refinery keeps for the board and Science, and the share of the target behavior a level 2 readout calls a trace.',
      source: { question: 'Q91' },
    }),
    incidents: entry({
      schema: z.strictObject({
        nt9: z.number().min(0).max(1),
        unstable: z.number().min(0).max(1),
        perEdge: z.number().min(0).max(1),
        perLevel: z.number().min(0).max(0.25),
        most: z.number().min(0).max(1),
        injuryChance: z.number().min(0).max(1),
      }),
      value: {
        nt9: 0.05,
        unstable: 0.08,
        perEdge: 0.04,
        perLevel: 0.15,
        most: 0.25,
        injuryChance: 0.2,
      },
      unit: 'fraction',
      description:
        'Refining incidents (0060 40h): the chance a batch aimed at NT-9 or an unstable behavior flares, plus more for each setting at an edge, cut by 15% for each department level above 1 and never above 25%. A flare loses the batch; one in five also hurts one crew member (the injury hook, E16). Never anything worse.',
      source: { question: 'Q91' },
    }),
    analysis: entry({
      schema: z.strictObject({
        time: GameDurationSchema,
        minTests: z.number().int().positive(),
        halfWidth: z.array(z.number().int().min(1).max(3)).length(5),
      }),
      value: { time: gameDays(10), minTests: 3, halfWidth: [2, 2, 1, 1, 1] },
      unit: 'gameDuration',
      description:
        "Science's analyze results task (0060 R5): how long it takes (about 40 real minutes), how many test batches it needs, and by Science level how many steps either side of a peak its window reaches (5 steps wide at levels 1–2, 3 from level 3; never a single point, so it narrows the search without solving it).",
      source: { question: 'Q91' },
    }),
    production: entry({
      schema: z.strictObject({
        batch: z.number().positive(),
        perLevel: z.number().min(0),
        time: z.strictObject({
          'nt-7': GameDurationSchema,
          'nt-8': GameDurationSchema,
          'nt-9': GameDurationSchema,
          unstable: GameDurationSchema,
        }),
        incidentShare: z.number().min(0).max(1),
      }),
      value: {
        batch: 40,
        perLevel: 0.25,
        time: {
          'nt-7': gameDays(15),
          'nt-8': gameDays(23),
          'nt-9': gameDays(46),
          unstable: gameDays(15),
        },
        incidentShare: 0.5,
      },
      unit: 'amount',
      description:
        "Production runs on the vessel's onboard refinery (0060 40e, 40f): kg of ore a run takes at most (40, a quarter more each department level above 1), how long a run takes before department factors and the Process's variant (about 1, 1.5 and 3 real hours for NT-7, NT-8 and NT-9; unstable behaviors as NT-7), and how much of a test batch's incident chance a known Process keeps.",
      source: { question: 'Q91' },
    }),
    standard: entry({
      schema: z.strictObject({
        orePer: z.strictObject({
          'nt-7': z.number().positive(),
          'nt-8': z.number().positive(),
          'nt-9': z.number().positive(),
        }),
        timeFactor: z.strictObject({
          'nt-7': z.number().positive(),
          'nt-8': z.number().positive(),
          'nt-9': z.number().positive(),
        }),
      }),
      value: {
        orePer: { 'nt-7': 6, 'nt-8': 12, 'nt-9': 120 },
        timeFactor: { 'nt-7': 1, 'nt-8': 1, 'nt-9': 1.5 },
      },
      unit: 'amount',
      description:
        "The A.R.I. Standard Protocols (0060 R3): kg of standard ore per kg made (decent for NT-7 and NT-8, a little worse than a good Process's 5 and 10; crude for NT-9, 3× a good Process's 40, the same ratio as the stranding protocol on residual ore) and how much slower than a production run they are.",
      source: { question: 'Q91' },
    }),
  },
  fabrication: {
    recipes: entry({
      schema: z.array(
        z.strictObject({
          id: z.string().regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/),
          name: z.string().min(1),
          inputs: z.record(z.string(), z.number().positive()),
          output: z.strictObject({ id: z.string(), kg: z.number().positive() }),
          time: GameDurationSchema,
          facility: z.enum(['vessel', 'fabricator']),
        }),
      ),
      value: [
        // Refined materials (Mining and Refining).
        recipe('water', 'Melt and filter Water Ice', { 'water-ice': 10 }, ['water', 9], 4),
        recipe('iron', 'Smelt Iron Ore', { 'iron-ore': 10 }, ['iron', 6], 8),
        recipe(
          'iron-from-regolith',
          'Extract Iron from Regolith',
          { regolith: 20 },
          ['iron', 2],
          12,
        ),
        recipe('steel', 'Make Steel from Iron and Carbon', { iron: 6, carbon: 1 }, ['steel', 6], 8),
        recipe(
          'steel-from-ore',
          'Smelt Steel straight from Iron Ore (crude)',
          { 'iron-ore': 16 },
          ['steel', 5],
          15,
        ),
        recipe('aluminum', 'Refine and smelt Bauxite', { bauxite: 10 }, ['aluminum', 4], 15),
        recipe('copper', 'Smelt Copper Ore', { 'copper-ore': 10 }, ['copper', 5], 8),
        recipe(
          'carbon',
          'Reduce Carbon Dioxide to Carbon',
          { 'carbon-dioxide': 10 },
          ['carbon', 2],
          8,
        ),
        recipe('carbon-from-graphite', 'Purify Graphite', { graphite: 5 }, ['carbon', 4], 5),
        recipe(
          'silicon',
          'Reduce Silica Sand with Carbon',
          { 'silica-sand': 10, carbon: 2 },
          ['silicon', 4],
          8,
        ),
        recipe(
          'silicon-from-regolith',
          'Extract Silicon from Regolith',
          { regolith: 20 },
          ['silicon', 3],
          15,
        ),
        recipe('glass', 'Melt Silica Sand into Glass', { 'silica-sand': 10 }, ['glass', 8], 6),
        recipe('lead', 'Smelt Galena', { galena: 10 }, ['lead', 6], 8),
        recipe(
          'sintered-bricks',
          'Sinter Regolith into bricks',
          { regolith: 10 },
          ['sintered-bricks', 8],
          6,
        ),
        recipe(
          'coolants-from-water',
          'Blend Coolant from Water',
          { water: 10 },
          ['coolants', 5],
          15,
        ),
        recipe('coolants', 'Blend Coolant from Ammonia', { ammonia: 6 }, ['coolants', 5], 6),
        // Medical Extracts, the biological ingredient of treatments (AR-0169, 0074): the A.R.I.
        // standard from Fauna Harvest or Plant Biomass, or richer from Solace Lichen.
        recipe(
          'medical-extracts-from-fauna',
          'Render Medical Extracts from Fauna Harvest',
          { 'fauna-harvest': 10 },
          ['medical-extracts', 1],
          8,
        ),
        recipe(
          'medical-extracts-from-plants',
          'Press Medical Extracts from Plant Biomass',
          { 'plant-biomass': 10 },
          ['medical-extracts', 1],
          8,
        ),
        recipe(
          'medical-extracts-from-lichen',
          'Distill Medical Extracts from Solace Lichen',
          { 'solace-lichen': 2 },
          ['medical-extracts', 2],
          8,
        ),
        recipe(
          'coolants-from-phase-ice',
          'Blend Coolant from Phase Ice',
          { 'phase-ice': 3 },
          ['coolants', 3],
          4,
        ),
        recipe(
          'stainless-steel',
          'Alloy Stainless Steel',
          { iron: 6, chromium: 2, nickel: 1 },
          ['stainless-steel', 8],
          10,
          'fabricator',
        ),
        // Components (Engineering).
        recipe(
          'structural-frame',
          'Build a Structural Frame',
          { steel: 20, aluminum: 10 },
          ['structural-frame', 25],
          30,
        ),
        recipe('wiring', 'Draw Copper Wiring', { copper: 5 }, ['wiring', 5], 8),
        recipe(
          'circuit-boards',
          'Make Circuit Boards',
          { copper: 2, silicon: 2, glass: 1 },
          ['circuit-boards', 4],
          20,
        ),
        recipe(
          'coolant-systems',
          'Build Coolant Systems',
          { coolants: 10, copper: 4 },
          ['coolant-systems', 12],
          20,
        ),
        recipe('shielding', 'Cast Lead Shielding', { lead: 30 }, ['shielding', 30], 15),
        recipe(
          'shielding-from-ice',
          'Pack Water Ice Shielding',
          { 'water-ice': 120 },
          ['shielding', 60],
          10,
        ),
        recipe(
          'shielding-from-bricks',
          'Lay Sintered Brick Shielding',
          { 'sintered-bricks': 60 },
          ['shielding', 40],
          30,
        ),
        recipe(
          'machinery',
          'Build Machinery',
          { steel: 10, copper: 3, lubricants: 1 },
          ['machinery', 12],
          25,
          'fabricator',
        ),
      ],
      unit: 'amount',
      description:
        'Recipes for refined materials and components (0060 40j, materials.md): kg in, kg out, game days a batch takes before department factors (4 to 30, about 15 minutes to 2 real hours), and the facility (the vessel, or a Fabricator at a holding, 0069). Refined materials are made by Mining and Refining, components by Engineering; where a material has more than one product or route the Commander picks the recipe. The jump drive repairs’ materials can all be made on the vessel from what every arrival system guarantees (the crude Steel and the Regolith Silicon routes need no carbon; Coolant blends from water, 0088).',
      source: { question: 'Q99' },
    }),
  },
  favor: {
    restPoints: entry({
      schema: z.strictObject({
        internalFactions: z.number().min(0).max(100),
        enclaves: z.number().min(0).max(100),
        ariBeforeDefection: z.number().min(0).max(100),
      }),
      value: { internalFactions: 50, enclaves: 50, ariBeforeDefection: 60 },
      unit: 'amount',
      description:
        'The favor each holder fades toward (0099 F1): Neutral for internal factions and Enclaves, Friendly for A.R.I. before defection. After defection A.R.I. favor does not fade.',
      source: { settled: '0099' },
    }),
    npcFactionRestPoint: entry({
      schema: z.number().min(0).max(100),
      value: 50,
      unit: 'amount',
      description:
        'The favor NPC factions fade toward. 0099 F1 names internal factions, Enclaves and A.R.I.; Neutral, as for Enclaves, is proposed. Provisional.',
      source: { question: 'Q120' },
    }),
    fadeHalfLife: entry({
      schema: GameDurationSchema,
      value: gameYears(7),
      unit: 'gameDuration',
      description:
        'How long fading takes to halve the distance between favor and its rest point (0099 F5: 7 game years, 7 real days).',
      source: { settled: '0099' },
    }),
    rippleShare: entry({
      schema: z.number().min(0).max(1),
      value: 0.25,
      unit: 'fraction',
      description:
        "How much of a favor change ripples to each holder that has an opinion of the holder changed: this share times the receiver's opinion, −1 to +1 (0099 F3, F5). One hop only.",
      source: { settled: '0099' },
    }),
    commanderRippleShare: entry({
      schema: z.number().min(0).max(1),
      value: 0.125,
      unit: 'fraction',
      description:
        "How much of a chosen action toward another Commander ripples through each Enclave's opinion of them (0034 64d, 0099 F5).",
      source: { settled: '0099' },
    }),
    rivalOpinion: entry({
      schema: z.number().min(-1).max(0),
      value: -0.5,
      unit: 'fraction',
      description:
        "Rival internal factions' opinion of each other, −1 to +1: the Guard and the Exchange, the Academy and the Remembrance, the A.R.I. Loyalists and the Crew, the Guilds and the Colonists (0079). Provisional.",
      source: { question: 'Q120' },
    }),
    startingFavor: entry({
      schema: z.strictObject({
        crew: z.number().min(0).max(100),
        ariLoyalists: z.number().min(0).max(100),
        colonists: z.number().min(0).max(100),
        otherFactions: z.number().min(0).max(100),
        conqueredPeople: z.number().min(0).max(100),
        ari: z.number().min(0).max(100),
      }),
      value: {
        crew: 60,
        ariLoyalists: 60,
        colonists: 55,
        otherFactions: 50,
        conqueredPeople: 20,
        ari: 75,
      },
      unit: 'amount',
      description:
        'Starting favor (0–100): the Crew and the A.R.I. Loyalists at the start, the Colonists and other internal factions when they appear, each conquered people, and A.R.I.',
      source: { settled: '0099' },
    }),
    offlineFloorLiftsAfter: entry({
      schema: z.number().int().min(0),
      value: 12 * 3_600_000,
      unit: 'realDuration',
      description:
        'How long a Commander must be back before the offline favor floor stops holding ambient losses (0099 F5).',
      source: { settled: '0099' },
    }),
    collapseCrisisLength: entry({
      schema: z
        .number()
        .int()
        .min(2 * 24 * 3_600_000),
      value: 3 * 24 * 3_600_000,
      unit: 'realDuration',
      description:
        "How long a Collapse Crisis lasts before it can end the game (0082 56a: about 3 real days; canon's floor is 2).",
      source: { question: 'Q108' },
    }),
    finalWarningLength: entry({
      schema: z.number().int().min(0),
      value: 24 * 3_600_000,
      unit: 'realDuration',
      description:
        'The Final Warning opens this long before a Collapse Crisis ends: its last day (0082 56a).',
      source: { settled: '0082' },
    }),
    finalWarningGrace: entry({
      schema: z
        .number()
        .int()
        .min(24 * 3_600_000),
      value: 24 * 3_600_000,
      unit: 'realDuration',
      description:
        'A Collapse Crisis can end the game only this long after the Commander has seen the Final Warning (0082 56a).',
      source: { settled: '0082' },
    }),
    unseenWarningRecheck: entry({
      schema: z.number().int().min(3_600_000),
      value: 24 * 3_600_000,
      unit: 'realDuration',
      description:
        'How long a Collapse Crisis extends when it reaches its end with the Final Warning not yet seen.',
      source: { question: 'Q108' },
    }),
    unrestOutputPenalty: entry({
      schema: z.number().min(0).max(1),
      value: 0.1,
      unit: 'fraction',
      description:
        'How much output drops while combined favor is Unfriendly or worse (Unrest, 0082 56a).',
      source: { question: 'Q108' },
    }),
    concessionGain: entry({
      schema: z.number().min(0),
      value: 15,
      unit: 'amount',
      description: 'Favor a troubled faction gains from Concessions, autonomy (0082 56c).',
      source: { question: 'Q108' },
    }),
    concessionOutputCost: entry({
      schema: z.number().min(0).max(1),
      value: 0.05,
      unit: 'fraction',
      description: 'Output lost for each concession in force (0082 56c: autonomy costs output).',
      source: { question: 'Q108' },
    }),
    concessionDuration: entry({
      schema: GameDurationSchema,
      value: gameYears(10),
      unit: 'gameDuration',
      description: 'How long a concession stays in force, costing output and control.',
      source: { question: 'Q108' },
    }),
    amnestyGain: entry({
      schema: z.number().min(0),
      value: 15,
      unit: 'amount',
      description:
        'Favor every rebel faction (Hostile or worse) and the Colonists gain from an Amnesty (0082 56c).',
      source: { question: 'Q108' },
    }),
    amnestyGuardCost: entry({
      schema: z.number().min(0),
      value: 10,
      unit: 'amount',
      description: 'Favor the Guard loses when the Commander pardons rebels (0082 56c).',
      source: { question: 'Q108' },
    }),
    amnestyCooldown: entry({
      schema: GameDurationSchema,
      value: gameYears(1),
      unit: 'gameDuration',
      description: 'How long after an Amnesty before another can be granted.',
      source: { question: 'Q108' },
    }),
    reliefFavorPerUnit: entry({
      schema: z.number().min(0),
      value: 0.1,
      unit: 'amount',
      description:
        'Favor per unit of food, materials or currency handed out as Relief, shared among the chosen factions (0082 56c).',
      source: { question: 'Q108' },
    }),
    reliefCapPerFaction: entry({
      schema: z.number().min(0),
      value: 15,
      unit: 'amount',
      description: 'The most favor one Relief can give each faction.',
      source: { question: 'Q108' },
    }),
    breakawayStartingFavor: entry({
      schema: z.number().min(0).max(100),
      value: 21.43,
      unit: 'amount',
      description:
        "A Breakaway's favor toward the Commander it left, when it forms: mid-Hostile (0082 56d).",
      source: { question: 'Q108' },
    }),
    awayAfter: entry({
      schema: z.number().int().min(0),
      value: 3_600_000,
      unit: 'realDuration',
      description:
        'How long without a visit before a Commander counts as away for the offline favor floor; a visit after a longer gap is a return.',
      source: { question: 'Q120' },
    }),
    prosperityGain: entry({
      schema: z.number().min(0).max(100),
      value: 1,
      unit: 'amount',
      description:
        'Prosperity: the favor every internal faction gains each game year while needs are met (0099 F5).',
      source: { settled: '0099' },
    }),
    prosperityNeedsMet: entry({
      schema: z.number().min(0).max(1),
      value: 0.8,
      unit: 'fraction',
      description: 'The share of needs that must be met for prosperity (0099 F5).',
      source: { settled: '0099' },
    }),
    integrationTime: entry({
      schema: GameDurationSchema,
      value: gameYears(30),
      unit: 'gameDuration',
      description:
        'How long a conquered people stays at Friendly or better before it merges into the regular factions (0099 F5).',
      source: { settled: '0099' },
    }),
    undergroundShrink: entry({
      schema: z.number().min(0).max(1),
      value: 0.03,
      unit: 'fraction',
      description: 'How much of its share the loyalist underground loses each game year (0099 F5).',
      source: { settled: '0099' },
    }),
    undergroundWinOverTime: entry({
      schema: GameDurationSchema,
      value: gameYears(14),
      unit: 'gameDuration',
      description:
        'How long the underground stays at Friendly or better before it is won over and ends (0099 F5).',
      source: { settled: '0099' },
    }),
    purgeRestShifts: entry({
      schema: z.strictObject({ remembrance: z.number(), colonists: z.number() }),
      value: { remembrance: -15, colonists: -10 },
      unit: 'amount',
      description:
        "How far a purge moves the Remembrance's and the Colonists' rest points (0099 F5).",
      source: { settled: '0099' },
    }),
    purgeRestShiftFor: entry({
      schema: GameDurationSchema,
      value: gameYears(90),
      unit: 'gameDuration',
      description: "How long a purge's rest point shifts last (0099 F5).",
      source: { settled: '0099' },
    }),
    purgeGuardGain: entry({
      schema: z.number().min(0).max(100),
      value: 3,
      unit: 'amount',
      description: 'The favor the Guard gains from a purge, instead of dropping a tier (0099 F5).',
      source: { settled: '0099' },
    }),
    atrocityLoss: entry({
      schema: z.number().min(0).max(100),
      value: 20,
      unit: 'amount',
      description:
        'The favor every holder who learns of an Atrocity loses; the victim goes to Hated (0099 F5).',
      source: { settled: '0099' },
    }),
    troubleByTier: entry({
      schema: z.strictObject({
        unfriendly: z.number().min(0).max(1),
        hostile: z.number().min(0).max(1),
        hated: z.number().min(0).max(1),
      }),
      value: { unfriendly: 0.1, hostile: 0.25, hated: 0.4 },
      unit: 'fraction',
      description:
        'The trouble a faction causes in its own area by its tier: 0.25 is a 25% effect (0099 F5).',
      source: { settled: '0099' },
    }),
    severeEventCheckEvery: entry({
      schema: GameDurationSchema,
      value: gameDays(90),
      unit: 'gameDuration',
      description:
        'How often a Hated faction is checked for its severe event (mutiny risk, strike, desertion, uprising, sabotage, protest).',
      source: { question: 'Q120' },
    }),
    severeEventChance: entry({
      schema: z.number().min(0).max(1),
      value: 0.25,
      unit: 'fraction',
      description: 'The chance each check of a Hated faction brings its severe event.',
      source: { question: 'Q120' },
    }),
    influenceShares: entry({
      schema: z
        .strictObject({ population: z.number().min(0).max(1), clout: z.number().min(0).max(1) })
        .refine((s) => Math.abs(s.population + s.clout - 1) < 1e-9, 'The shares must sum to 1.'),
      value: { population: 0.6, clout: 0.4 },
      unit: 'fraction',
      description:
        "How an internal faction's influence splits between its share of the people and its share of the role clout (0099 F5).",
      source: { settled: '0099' },
    }),
    roleClout: entry({
      schema: z.strictObject({
        crew: z.number().min(0),
        colonists: z.number().min(0),
        'ari-loyalists': z.number().min(0),
        academy: z.number().min(0),
        guilds: z.number().min(0),
        guard: z.number().min(0),
        exchange: z.number().min(0),
        remembrance: z.number().min(0),
        frontier: z.number().min(0),
        conquered: z.number().min(0),
      }),
      value: {
        crew: 20,
        colonists: 5,
        'ari-loyalists': 10,
        academy: 10,
        guilds: 10,
        guard: 15,
        exchange: 10,
        remembrance: 10,
        frontier: 5,
        conquered: 0,
      },
      unit: 'amount',
      description:
        "Role clout points per internal faction type: 40% of a faction's influence comes from its share of the clout (0099 F5).",
      source: { settled: '0099' },
    }),
  },
  survival: {
    passengers: entry({
      schema: z.number().int().min(0),
      value: 2500,
      unit: 'count',
      description: 'Passengers in cryostasis when the vessel arrives (0047 77a).',
      source: { settled: '0047' },
    }),
    foodPerPerson: entry({
      schema: z.number().positive(),
      value: 250,
      unit: 'amount',
      description: 'kg of food one awake person eats in a game year (0047 77b).',
      source: { settled: '0047' },
    }),
    openingArc: entry({
      schema: z.strictObject({ years: z.number().positive(), margin: z.number().min(0) }),
      value: { years: 6, margin: 0.25 },
      unit: 'amount',
      description:
        'How long the opening arc runs in game years (repairing the jump drive takes 3–5 real days, 0056, Q38; most Commanders found around real day 5–8, 0049), and the margin the food guarantee keeps over it: the lowest food roll must feed the awake crew that long and the margin more, with no hunting (0048).',
      source: { question: 'Q95' },
    }),
    rationing: entry({
      schema: z.strictObject({
        share: z.number().positive().max(1),
        slowdown: z.number().min(1),
        favor: z.number().min(0),
        interval: GameDurationSchema,
      }),
      value: { share: 0.6, slowdown: 1.2, favor: 1, interval: gameMonths(1) },
      unit: 'amount',
      description:
        "Rationing (AR-0164; 0062 92e): the share of a full ration everyone eats; how much slower every department's tasks run on short rations (a multiplier on the morale factor); the ambient favor it costs each game month with every internal faction, twice that with factions that object to shortages; and that month (about 2 real hours).",
      source: { question: 'Q95' },
    }),
    starvation: entry({
      schema: z.strictObject({
        interval: GameDurationSchema,
        share: z.number().positive().max(1),
        perDeath: z.number().min(0),
      }),
      value: { interval: gameMonths(1), share: 0.02, perDeath: 0.5 },
      unit: 'amount',
      description:
        'Starvation (AR-0164; 0047 77c): with the food gone, every game month (about 2 real hours) this share of those awake die (at least one), and each death costs this much ambient favor with every internal faction, twice that with factions that object to shortages. Ambient, so the offline floor holds it back while the Commander is away (0049).',
      source: { question: 'Q95' },
    }),
    cryo: entry({
      schema: z.strictObject({
        interval: GameDurationSchema,
        wakeGroup: z.number().int().min(1),
        coverYears: z.number().min(0),
        restless: z.number().min(0),
      }),
      value: { interval: gameMonths(1), wakeGroup: 50, coverYears: 1, restless: 0.2 },
      unit: 'amount',
      description:
        "Cryostasis (AR-0165; 0047 77c, 0062 92e, 0065 10g): the cryo bay pays its NT-7 this far ahead (a game month, about 2 real hours); passengers the NT-7 can't cover wake in groups this size; the standing wake order wakes a wave only if food then covers everyone awake for this many game years; and after founding, each month anyone is left asleep costs this much ambient favor with every internal faction (twice with factions that object to shortages).",
      source: { question: 'Q95' },
    }),
    hunting: entry({
      schema: z.strictObject({
        time: GameDurationSchema,
        surveyTime: GameDurationSchema,
        batch: z.number().positive(),
        perLevel: z.number().min(0),
        meatShare: z.number().min(0).max(1),
        harvestShare: z.number().min(0).max(1),
        similarity: z.strictObject({
          'carbon-water': z.number().min(0).max(1),
          'carbon-ammonia': z.number().min(0).max(1),
          'carbon-methane': z.number().min(0).max(1),
          silicon: z.number().min(0).max(1),
          synthetic: z.number().min(0).max(1),
          energy: z.number().min(0).max(1),
        }),
        toxicity: z.number().min(0).max(1),
        poisonShare: z.number().min(0).max(1),
      }),
      value: {
        time: gameDays(30),
        surveyTime: gameDays(15),
        batch: 3000,
        perLevel: 0.2,
        meatShare: 0.5,
        harvestShare: 0.1,
        similarity: {
          'carbon-water': 0.65,
          'carbon-ammonia': 0.15,
          'carbon-methane': 0.1,
          silicon: 0.05,
          synthetic: 0.05,
          energy: 0.05,
        },
        toxicity: 0.4,
        poisonShare: 0.05,
      },
      unit: 'amount',
      description:
        "Hunting (AR-0166; 0046 83, 0042 80a): a hunt's base time (a game month, about 2 real hours) and a species survey's; the kg one hunt carries back, plus this share per Hunting level above 1; the share of it that is meat and the share that is Fauna Harvest for the cargo hold; Biochemical Similarity by chemistry (edible carbon-and-water life uses its own nutrition instead, 0.4–0.9; this value is for carbon-and-water life that can't be eaten); the chance scale for toxic meat (chance = scale × (1 − similarity)); and the share of those awake that toxic meat poisons (at least one). Meat feeds by similarity: 1 kg of meat is `similarity` kg of food.",
      source: { question: 'Q95' },
    }),
    injuries: entry({
      schema: z.strictObject({
        untreated: z.strictObject({
          minor: GameDurationSchema,
          serious: GameDurationSchema,
          critical: GameDurationSchema,
        }),
        criticalDeaths: z.number().min(0).max(1),
        treatTime: GameDurationSchema,
        treatedHeal: GameDurationSchema,
        medpacsPerPerson: z.number().positive(),
        fieldMedicine: z.strictObject({
          time: z.number().positive(),
          medpacs: z.number().positive(),
        }),
        landing: z.strictObject({ perHazard: z.number().min(0).max(1), heavyGravity: z.number() }),
        hunting: z.number().min(0).max(1),
        incidentSeverity: InjurySeverityTuning,
      }),
      value: {
        untreated: { minor: gameMonths(2), serious: gameMonths(3), critical: gameMonths(3) },
        criticalDeaths: 0.5,
        treatTime: gameDays(10),
        treatedHeal: gameMonths(1),
        medpacsPerPerson: 1,
        fieldMedicine: { time: 0.5, medpacs: 0.5 },
        landing: { perHazard: 0.15, heavyGravity: 1.5 },
        hunting: 0.3,
        incidentSeverity: 'serious',
      },
      unit: 'amount',
      description:
        "Injuries (AR-0167; 0041 79c, 0042 80i): how long an untreated injury stays at each severity (minor ones then heal, serious ones worsen to critical, critical ones kill this share, at least one, and the rest pull through as minor); a treatment's base time and how long treated crew take to heal after it; Medpacs a person; Field Medicine's (Bloom) factors on healing time and Medpacs; a landing party's injury chance per dangerous hazard where it sets down, with gravity above `heavyGravity` g counting as one; the chance scale for prey hurting a hunting party (× the species' threat, 0–1); and the severity of incident and accident injuries. A game month is about 2 real hours.",
      source: { question: 'Q95' },
    }),
    outbreaks: entry({
      schema: z.strictObject({
        base: z.strictObject({
          landing: z.number().min(0).max(1),
          hunting: z.number().min(0).max(1),
          eating: z.number().min(0).max(1),
          enclave: z.number().min(0).max(1),
          trade: z.number().min(0).max(1),
        }),
        halfStep: GameDurationSchema,
        outputLoss: z.strictObject({
          mild: z.number().min(0).max(0.95),
          serious: z.number().min(0).max(0.95),
          severe: z.number().min(0).max(0.95),
          critical: z.number().min(0).max(0.95),
        }),
        deaths: z.strictObject({
          mild: z.number().min(0),
          serious: z.number().min(0),
          severe: z.number().min(0),
          critical: z.number().min(0),
        }),
        favor: z.strictObject({
          mild: z.number().min(0),
          serious: z.number().min(0),
          severe: z.number().min(0),
          critical: z.number().min(0),
        }),
        treatTime: GameDurationSchema,
        dosesPerPerson: z.number().positive(),
        enclaveFavor: z.number().min(0),
        pathogens: z.strictObject({
          perType: z.number().int().min(1),
          lethality: z.tuple([z.number().positive(), z.number().positive()]),
          clearChance: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]),
        }),
      }),
      value: {
        base: { landing: 0.05, hunting: 0.1, eating: 0.04, enclave: 0.03, trade: 0.02 },
        halfStep: gameDays(45),
        outputLoss: { mild: 0.1, serious: 0.25, severe: 0.5, critical: 0.75 },
        deaths: { mild: 0, serious: 0.1, severe: 0.01, critical: 0.03 },
        favor: { mild: 0, serious: 0.25, severe: 0.5, critical: 1 },
        treatTime: gameDays(10),
        dosesPerPerson: 0.1,
        enclaveFavor: 5,
        pathogens: { perType: 6, lethality: [0.6, 1.4], clearChance: [0.1, 0.4] },
      },
      unit: 'amount',
      description:
        "Outbreaks (AR-0168; 0041, 0042, 0062 92f): base chance per exposure (0042 80a: landing on or surveying a world with life, hunting, eating hunted meat (proposed), Enclave contact, traded goods), times Biochemical Similarity and (1 − resistance); a half-step's length (45 game days, about 3 real hours: a level every ~6, 0042 80c); output lost at each level (0042 80b); deaths per half-step — at Serious the chance of one death, from Severe the share of those awake — times the pathogen's lethality; ambient favor lost with every internal faction per half-step; a Medpac treatment's base time and doses per person awake; favor lost with an Enclave the crew infects; and the galaxy's pathogens: how many of each infection type, and the ranges of their lethality and of a Mild outbreak's chance to clear up each half-step.",
      source: { question: 'Q95' },
    }),
    medicine: entry({
      schema: z.strictObject({
        researchMilestone: z.number().int().min(0),
        researchTime: GameDurationSchema,
        resistance: z.tuple([
          z.number().min(0).max(1),
          z.number().min(0).max(1),
          z.number().min(0).max(1),
          z.number().min(0).max(1),
          z.number().min(0).max(0.99),
        ]),
        resistanceTime: GameDurationSchema,
        resistanceExtracts: z.number().positive(),
        recipes: z.strictObject({
          time: GameDurationSchema,
          medpac: z.strictObject({
            inputs: z.record(z.string(), z.number().positive()),
            output: z.number().int().min(1),
          }),
          treatment: z.strictObject({
            inputs: z.record(z.string(), z.number().positive()),
            output: z.number().int().min(1),
          }),
          lichen: z.strictObject({
            inputs: z.record(z.string(), z.number().positive()),
            output: z.number().int().min(1),
          }),
        }),
      }),
      value: {
        researchMilestone: 1,
        researchTime: gameMonths(4),
        resistance: [0.15, 0.3, 0.45, 0.6, 0.75],
        resistanceTime: gameMonths(3),
        resistanceExtracts: 2,
        recipes: {
          time: gameDays(10),
          medpac: { inputs: { water: 10, polymers: 4, carbon: 1 }, output: 10 },
          treatment: { inputs: { water: 5, polymers: 2, 'medical-extracts': 2 }, output: 10 },
          lichen: { inputs: { water: 5, polymers: 2, 'solace-lichen': 0.5 }, output: 15 },
        },
      },
      unit: 'amount',
      description:
        "Medicine (AR-0169; 0041 79f–79h, 0042 80f, 0074): the milestone from which treatment research opens (it also needs samples: an outbreak of that type) and its base time (about 8 real hours); resistance's reductions by level (0042 80f, never full immunity), a level's base time (times the level being reached) and its Medical Extracts (kg, times the level); and one batch of medical supplies (kg of cargo in, Medpacs or doses out, base time a batch): Medpacs from common materials, the A.R.I. standard treatment from Medical Extracts, and the better treatment from Solace Lichen, more doses a batch.",
      source: { question: 'Q95' },
    }),
    lab: entry({
      schema: z.strictObject({
        symptoms: z.number().int().min(1).max(5),
        spreadsBy: z.number().int().min(1).max(5),
        tests: z.strictObject({
          culture: z.strictObject({ time: GameDurationSchema, medpacs: z.number().int().min(0) }),
          stain: z.strictObject({ time: GameDurationSchema, medpacs: z.number().int().min(0) }),
          'sequencing-panel': z.strictObject({
            time: GameDurationSchema,
            medpacs: z.number().int().min(0),
          }),
          'exposure-tracing': z.strictObject({
            time: GameDurationSchema,
            medpacs: z.number().int().min(0),
          }),
        }),
        trial: z.strictObject({
          time: GameDurationSchema,
          doseShare: z.number().positive().max(1),
        }),
        identifiedResearch: z.number().positive().max(1),
        targetedDoses: z.number().positive().max(1),
      }),
      value: {
        symptoms: 2,
        spreadsBy: 4,
        tests: {
          culture: { time: gameDays(15), medpacs: 2 },
          stain: { time: gameDays(8), medpacs: 1 },
          'sequencing-panel': { time: gameDays(15), medpacs: 3 },
          'exposure-tracing': { time: gameDays(11), medpacs: 0 },
        },
        trial: { time: gameDays(11), doseShare: 0.5 },
        identifiedResearch: 0.25,
        targetedDoses: 0.5,
      },
      unit: 'amount',
      description:
        "The pathogen puzzle (AR-0170; 0078 98d): symptoms per pathogen (of five; an outbreak presents one) and the exposure sources each can come by (of five); each lab test's base time (game days: about an hour, 30 minutes, an hour and 45 minutes) and Medpacs; the treatment trial's base time and the share of a treatment's doses it uses; how much of treatment research's time is left once a pathogen of that type is identified; and the share of doses a targeted treatment (a Treatment Protocol) needs.",
      source: { question: 'Q105' },
    }),
    cryoBurn: entry({
      schema: z.number().positive(),
      value: 0.01,
      unit: 'amount',
      description:
        'kg of NT-7 that keeps one passenger in cryostasis for a game year: 25 kg a game year for all 2,500 (AR-0163, AR-0165).',
      source: { question: 'Q95' },
    }),
    manifest: entry({
      schema: z.strictObject({
        foodYears: yearRange,
        nt7Years: yearRange,
        medpacs: countRange,
        credits: range,
        cargo: z.record(z.string(), range),
      }),
      value: {
        foodYears: [8, 12],
        nt7Years: [6, 10],
        medpacs: [20, 40],
        credits: [501, 1499],
        // Structural stock too thin for a Structural Frame (20 kg Steel and 10 kg Aluminum a
        // batch) or a batch of Wiring (5 kg Copper), and spare components the repairs don't use.
        cargo: {
          steel: [6, 12],
          aluminum: [3, 8],
          polymers: [4, 10],
          copper: [1, 4],
          solder: [1, 3],
          sensors: [1, 3],
          'power-cells': [1, 3],
        },
      },
      unit: 'amount',
      description:
        "The starting manifest's rolled ranges (0047, 0049): food in game years of the awake crew's eating; NT-7 in game years of every passenger in cryostasis; Medpacs; A.R.I. Credits (a credit inside 500–1,500 at each end, for the rounding the credits absorb); and kg of each structural material and spare component in the hold. NT-8 and NT-9 are rolled with the Nutrillium stock (`nutrillium.starting`). Food and NT-7 split what the other rolls leave of the fixed total value.",
      source: { question: 'Q95' },
    }),
    tanks: entry({
      schema: z.strictObject({
        water: z.number().min(0),
        oxygen: z.number().min(0),
        nitrogen: z.number().min(0),
      }),
      value: { water: 4000, oxygen: 1500, nitrogen: 1500 },
      unit: 'amount',
      description:
        "kg in the vessel's water, oxygen and nitrogen tanks at the start, the same for every kit (0047: moderate tanks; the ship recycles most).",
      source: { question: 'Q95' },
    }),
    values: entry({
      schema: z.record(z.string(), z.number().positive()),
      value: {
        food: 0.05,
        'nt-7': 40,
        'nt-8': 60,
        'nt-9': 400,
        medpac: 10,
        credit: 1,
        steel: 4,
        aluminum: 5,
        polymers: 3,
        copper: 6,
        solder: 8,
        sensors: 30,
        'power-cells': 25,
      },
      unit: 'amount',
      description:
        "Each starting item's value in A.R.I. Credits (per kg; per Medpac; per credit), for balancing every kit to the same total value (0047 77d). Not a trade price: each Enclave sets its own (0039).",
      source: { question: 'Q95' },
    }),
  },
});

export type Tuning = typeof tuning;
