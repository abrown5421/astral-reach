// The time scale (0013) and the game calendar (0104). This is the only module where the ratio
// between game time and real time, or the calendar's numbers, may appear (CLAUDE.md architecture
// rule 10). Lint forbids the literals elsewhere in packages/sim.

/** The time scale: 1 real day = 1 game year (0013). Fixed once a galaxy is live. */
export const GAME_YEARS_PER_REAL_DAY = 1;

/** Game days in a game year (no leap years, 0104). */
export const GAME_DAYS_PER_YEAR = 365;

/** Game months in a game year (0104). */
export const GAME_MONTHS_PER_YEAR = 12;

/** Lengths of the calendar months 1–12 in game days (0104). They sum to {@link GAME_DAYS_PER_YEAR}. */
export const GAME_MONTH_LENGTHS: readonly number[] = [
  31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
];

/** Unit lengths in milliseconds. Game and real time share them: a game hour is 3,600,000 game ms. */
export const MS_PER_SECOND = 1000;
export const MS_PER_MINUTE = 60 * MS_PER_SECOND;
export const MS_PER_HOUR = 60 * MS_PER_MINUTE;
export const MS_PER_DAY = 24 * MS_PER_HOUR;

/** Game milliseconds in a game year. */
export const GAME_MS_PER_YEAR = GAME_DAYS_PER_YEAR * MS_PER_DAY;

/** A game month as a duration: one twelfth of a year (0104). Calendar months keep their own lengths. */
export const GAME_MS_PER_MONTH = GAME_MS_PER_YEAR / GAME_MONTHS_PER_YEAR;

/** Game milliseconds that pass per real millisecond (365). Derived from {@link GAME_YEARS_PER_REAL_DAY}. */
export const GAME_SPEED = (GAME_YEARS_PER_REAL_DAY * GAME_MS_PER_YEAR) / MS_PER_DAY;
