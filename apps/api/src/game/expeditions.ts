// Begin Expedition (AR-0093; 0009, 0096 Y2–Y4): the server places a player's new Commander.
//
//   requirements → oldest enrolling galaxy with room (or a new one) → random unused region →
//   addCommander through the galaxy write path → link the Commander to the account
//
// The 25 cap holds under races: every join loads, checks room and saves with optimistic
// concurrency (architecture rule 11), so two joins can't both take the last place; the loser
// retries from a fresh load and lands in the next galaxy. Enrolling galaxies found full or past
// their window are closed on the way (AR-0094), so the next one can be created.
//
// Two writes, galaxy then account, aren't atomic: the Commander records its account ID, so if the
// link failed, the next Begin Expedition finds the Commander and links it instead of adding another.

import { randomInt as secureRandomInt } from 'node:crypto';
import {
  addCommander,
  advanceTo,
  closeEnrollmentIfDue,
  GENERATORS,
  hasRoom,
  tuning,
  usedRegions,
  type CommandResult,
  type ChronicleEntry,
  type ExpeditionRefusal,
  type GalaxyState,
  type MyGalaxy,
} from '@astral-reach/sim';
import type { ServerNow } from '../clock.js';
import { termsOutdated, mustAcceptTerms } from '../auth/age-gate.js';
import { ApiError } from '../http/errors.js';
import type { Logger } from '../logging/logger.js';
import type { AccountStore, PlayerAccount } from '../stores/accounts.js';
import type { GalaxyStore, GalaxySummaryFields } from '../stores/galaxies.js';
import { createGalaxy, galaxySummary } from './galaxy-lifecycle.js';
import { writeGalaxy } from './galaxy-write.js';
import type { GameRules } from './rules.js';

export interface ExpeditionDeps {
  readonly galaxies: GalaxyStore<GalaxyState>;
  readonly accounts: AccountStore;
  readonly rules: GameRules;
  readonly serverNow: ServerNow;
  readonly termsVersion: string;
  /** Secure random bytes, for new galaxies' seeds and IDs; Node's by default. */
  readonly randomBytes?: (size: number) => Uint8Array;
  /** A secure random integer in [0, max); Node's by default. Picks the starting region. */
  readonly randomInt?: (max: number) => number;
  /** The arrival system of a starting region; generated from the galaxy's seed by default. */
  readonly arrivalSystemOf?: (state: GalaxyState, regionIndex: number) => string;
}

export interface Expedition {
  readonly state: GalaxyState;
  readonly commanderId: string;
  readonly now: number;
  /** False when an earlier request had placed this Commander and only the account link was missing. */
  readonly placed: boolean;
}

/** The region's arrival system, from the galaxy's generation (about half a second). */
export function generatedArrivalSystem(state: GalaxyState, regionIndex: number): string {
  const found = GENERATORS.generatorFor(state.generatorVersion);
  if (!found.ok) throw new Error(found.error.message);
  const region = found.generator.space
    .galaxy(state.seed)
    .starts()
    .find((each) => each.index === regionIndex);
  if (region === undefined) throw new Error(`No starting region ${regionIndex}.`);
  return region.arrivalSystemId;
}

/** What one placement attempt did. */
type Outcome =
  { readonly kind: 'placed' | 'found'; readonly commanderId: string } | { readonly kind: 'full' };

function refuse(status: 'NOT_ALLOWED' | 'CONFLICT', reason: ExpeditionRefusal, message: string) {
  return new ApiError(status, message, { reason });
}

/**
 * The account's requirements for Begin Expedition and joining by code that aren't met yet
 * (0052 85d, 0053), in the order they're checked. The age gate isn't one: every account passed it
 * on creation (`ageCheck` is always adult).
 */
export function missingRequirements(
  account: PlayerAccount,
  termsVersion: string,
): ('TERMS_OUTDATED' | 'EMAIL_NOT_VERIFIED')[] {
  const missing: ('TERMS_OUTDATED' | 'EMAIL_NOT_VERIFIED')[] = [];
  if (mustAcceptTerms(account, termsVersion)) missing.push('TERMS_OUTDATED');
  const verified =
    account.emailVerified ||
    account.identities.google !== undefined ||
    account.identities.discord !== undefined;
  if (!verified) missing.push('EMAIL_NOT_VERIFIED');
  return missing;
}

/**
 * Everything that would refuse the account's Begin Expedition now (AR-0099), for the screen to
 * explain before the button: the account's own requirements, then `ALREADY_IN_ENROLLING_GALAXY`
 * when every enrolling galaxy with room already has its Commander (a new one opens only when that
 * closes). Read only: galaxies due to close are closed by the next Begin Expedition, not here.
 */
export async function expeditionRequirements(
  deps: Pick<ExpeditionDeps, 'galaxies' | 'serverNow' | 'termsVersion'>,
  account: PlayerAccount,
): Promise<ExpeditionRefusal[]> {
  const missing: ExpeditionRefusal[] = missingRequirements(account, deps.termsVersion);
  const now = deps.serverNow();
  const open = (await deps.galaxies.summaries({ status: 'enrolling' })).filter(
    (fields) => galaxySummary(fields, now).status === 'enrolling',
  );
  if (open.length > 0 && open.every((fields) => playsIn(fields, account))) {
    missing.push('ALREADY_IN_ENROLLING_GALAXY');
  }
  return missing;
}

/**
 * The account's galaxies (AR-0099), newest joined first. Summaries come from the store's cheap
 * projection; a galaxy stored before enrollments existed (document version 3 and earlier) is
 * loaded, which migrates it, instead. A linked galaxy that no longer exists is left out.
 */
export async function myGalaxies(
  deps: Pick<ExpeditionDeps, 'galaxies' | 'serverNow'>,
  account: PlayerAccount,
): Promise<MyGalaxy[]> {
  const links = currentLinks(account);
  const ids = links.map((commander) => commander.galaxyId);
  if (ids.length === 0) return [];
  const found = new Map<string, GalaxySummaryFields>(
    (await deps.galaxies.summaries({ galaxyIds: ids })).map((fields) => [fields.galaxyId, fields]),
  );
  for (const galaxyId of ids.filter((id) => !found.has(id))) {
    const loaded = await deps.galaxies.load(galaxyId);
    if (loaded.ok) found.set(galaxyId, loaded.state);
  }
  const now = deps.serverNow();
  return links
    .flatMap((commander) => {
      const fields = found.get(commander.galaxyId);
      if (fields === undefined) return [];
      return [
        {
          ...galaxySummary(fields, now),
          commanderId: commander.commanderId,
          joinedAt: commander.joinedAt,
        },
      ];
    })
    .sort((a, b) => b.joinedAt - a.joinedAt || a.galaxyId.localeCompare(b.galaxyId));
}

/**
 * The account's Chronicle (AR-0128; 0082 56f): each of its Commanders whose game is over, with
 * how it ended and what the civilization became, newest ended first. Each galaxy is brought up to
 * now first (not saved), so a fall that is due shows even before anyone opens that galaxy.
 */
export async function myChronicle(
  deps: Pick<ExpeditionDeps, 'galaxies' | 'rules' | 'serverNow'>,
  account: PlayerAccount,
): Promise<ChronicleEntry[]> {
  const entries: ChronicleEntry[] = [];
  const states = new Map<string, { state: GalaxyState; now: number } | null>();
  for (const link of account.commanders) {
    let at = states.get(link.galaxyId);
    if (at === undefined) {
      const loaded = await deps.galaxies.load(link.galaxyId);
      if (loaded.ok) {
        const now = Math.max(deps.serverNow(), loaded.state.advancedTo);
        const advanced = advanceTo(loaded.state, now, deps.rules.timerKinds);
        at = { state: advanced.ok ? advanced.state : loaded.state, now };
      } else {
        at = null;
      }
      states.set(link.galaxyId, at);
    }
    if (at === null) continue;
    const { state, now } = at;
    const ended = state.commanders[link.commanderId]?.ended;
    if (ended === undefined) continue;
    entries.push({
      galaxyId: link.galaxyId,
      galaxyName: galaxySummary(state, now).name,
      commanderId: link.commanderId,
      joinedAt: link.joinedAt,
      endedAt: ended.at,
      fate: ended.fate,
      civilizationId: ended.civilizationId,
    });
  }
  return entries.sort((a, b) => b.endedAt - a.endedAt || a.galaxyId.localeCompare(b.galaxyId));
}

/**
 * Whether the account has a linked Commander still playing in the galaxy: one per galaxy (0052),
 * but a Commander whose game is over doesn't count, so the player may rejoin while it enrolls
 * (0082 56f). A Commander placed but never linked (an earlier request failed midway) doesn't count
 * either: Begin Expedition finds and links it.
 */
export function playsIn(
  fields: Pick<GalaxySummaryFields, 'galaxyId' | 'commanders'>,
  account: Pick<PlayerAccount, 'accountId' | 'commanders'>,
): boolean {
  return Object.entries(fields.commanders).some(([commanderId, commander]) => {
    if (typeof commander !== 'object' || commander === null) return false;
    const record = commander as { readonly accountId?: unknown; readonly ended?: unknown };
    return (
      record.accountId === account.accountId &&
      record.ended === undefined &&
      account.commanders.some(
        (link) => link.galaxyId === fields.galaxyId && link.commanderId === commanderId,
      )
    );
  });
}

/**
 * The account's newest link to each galaxy: the Commander it plays there (or last played, if that
 * game is over). Earlier links to the same galaxy are Commanders whose game ended (0082 56f).
 */
export function currentLinks(account: PlayerAccount): PlayerAccount['commanders'] {
  const newest = new Map<string, PlayerAccount['commanders'][number]>();
  for (const link of account.commanders) newest.set(link.galaxyId, link);
  return [...newest.values()];
}

/** Refuses an account that can't begin an expedition (0052 85d, 0053). */
export function checkRequirements(account: PlayerAccount, termsVersion: string): void {
  const [missing] = missingRequirements(account, termsVersion);
  if (missing === 'TERMS_OUTDATED') throw termsOutdated();
  if (missing === 'EMAIL_NOT_VERIFIED') {
    throw refuse(
      'NOT_ALLOWED',
      'EMAIL_NOT_VERIFIED',
      'Verify your email, or sign in with Google or Discord, before you begin an expedition.',
    );
  }
}

/** What one placement attempt in a galaxy did. */
type Placement =
  | {
      readonly kind: 'placed' | 'found';
      readonly state: GalaxyState;
      readonly commanderId: string;
      readonly now: number;
    }
  | { readonly kind: 'full' }
  | { readonly kind: 'raced' };

/** Places the account's new Commander, links it, and answers where. */
export async function beginExpedition(
  deps: ExpeditionDeps,
  account: PlayerAccount,
  logger: Logger,
): Promise<Expedition> {
  checkRequirements(account, deps.termsVersion);
  const placer = createPlacer(deps, account);
  for (let attempt = 1; attempt <= tuning.lifecycle.joinAttempts.value; attempt++) {
    const galaxyId = await chooseGalaxy(deps, account, logger);
    const placement = await placer(galaxyId);
    if (placement.kind === 'full' || placement.kind === 'raced') continue; // choose again
    return finish(deps, account, placement, 'expedition-begun', attempt, logger);
  }
  throw new ApiError('CONFLICT', 'Galaxies are filling fast right now. Try again in a moment.');
}

/**
 * Places the account's new Commander in one given galaxy (joining by invite code, AR-0095), or
 * refuses: 409 `GALAXY_CLOSED` once it's closed or full, `ALREADY_IN_GALAXY` if the account has a
 * Commander still playing there.
 */
export async function joinGalaxy(
  deps: ExpeditionDeps,
  account: PlayerAccount,
  galaxyId: string,
  logger: Logger,
): Promise<Expedition> {
  checkRequirements(account, deps.termsVersion);
  const [fields] = await deps.galaxies.summaries({ galaxyIds: [galaxyId] });
  if (fields !== undefined && playsIn(fields, account)) {
    throw new ApiError('CONFLICT', 'You already have a Commander in that galaxy.', {
      reason: 'ALREADY_IN_GALAXY',
    });
  }
  const placer = createPlacer(deps, account);
  for (let attempt = 1; attempt <= tuning.lifecycle.joinAttempts.value; attempt++) {
    const placement = await placer(galaxyId);
    if (placement.kind === 'raced') continue;
    if (placement.kind === 'full') {
      throw new ApiError('CONFLICT', 'That galaxy is no longer taking new Commanders.', {
        reason: 'GALAXY_CLOSED',
      });
    }
    return finish(deps, account, placement, 'expedition-joined', attempt, logger);
  }
  throw new ApiError('CONFLICT', 'That galaxy is busy right now. Try again in a moment.');
}

/** Links the placed Commander to the account, logs it and answers. */
async function finish(
  deps: ExpeditionDeps,
  account: PlayerAccount,
  placement: Extract<Placement, { readonly state: GalaxyState }>,
  message: string,
  attempt: number,
  logger: Logger,
): Promise<Expedition> {
  const { state, commanderId, now } = placement;
  const commander = state.commanders[commanderId];
  await linkCommander(deps.accounts, account.accountId, {
    galaxyId: state.galaxyId,
    commanderId,
    joinedAt: commander?.joinedAt ?? now,
  });
  logger.info(placement.kind === 'placed' ? message : 'expedition-relinked', {
    accountId: account.accountId,
    galaxyId: state.galaxyId,
    commanderId,
    regionIndex: commander?.start?.regionIndex ?? null,
    commanderCount: Object.keys(state.commanders).length,
    status: state.enrollment.status,
    attempt,
  });
  return { state, commanderId, now, placed: placement.kind === 'placed' };
}

/**
 * One placement attempt in a galaxy, for this account: load, check room, pick a random unused
 * region, `addCommander`, save. Finds (rather than adds) a Commander an earlier request placed for
 * the account but didn't link. Arrival systems are worked out once per galaxy and region.
 */
function createPlacer(
  deps: ExpeditionDeps,
  account: PlayerAccount,
): (galaxyId: string) => Promise<Placement> {
  const randomInt = deps.randomInt ?? ((max: number) => secureRandomInt(max));
  const arrivalSystemOf = deps.arrivalSystemOf ?? generatedArrivalSystem;
  const arrivals = new Map<string, string>();
  const arrivalOf = (state: GalaxyState, regionIndex: number): string => {
    const key = `${state.galaxyId}/${regionIndex}`;
    let arrival = arrivals.get(key);
    if (arrival === undefined) {
      arrival = arrivalSystemOf(state, regionIndex);
      arrivals.set(key, arrival);
    }
    return arrival;
  };

  return async (galaxyId) => {
    // What the attempt did, set by `apply` (which runs once per load).
    let outcome: Outcome = { kind: 'full' };
    const apply = (state: GalaxyState, now: number): CommandResult => {
      const mine = Object.values(state.commanders).find(
        (c) => c.accountId === account.accountId && c.ended === undefined,
      );
      if (mine !== undefined) {
        outcome = { kind: 'found', commanderId: mine.id };
        return { ok: false, rejection: { code: 'CONFLICT', message: 'Already placed.' } };
      }
      if (!hasRoom(state, now)) {
        // The write path has already closed it if it was due: save that.
        outcome = { kind: 'full' };
        return { ok: true, state: closeEnrollmentIfDue(state, now), events: [] };
      }
      const used = usedRegions(state);
      const free = Array.from(
        { length: tuning.lifecycle.galaxyCapacity.value },
        (_, i) => i + 1,
      ).filter((index) => !used.has(index));
      const regionIndex = free[randomInt(free.length)];
      if (regionIndex === undefined) throw new Error('A galaxy with room has a free region.');
      const added = addCommander(
        state,
        {
          accountId: account.accountId,
          start: { regionIndex, arrivalSystemId: arrivalOf(state, regionIndex) },
          now,
        },
        deps.rules.startingParts,
      );
      // The account and region were checked above: a rejection here is a bug, not a race.
      if (!added.ok) throw new ApiError('INTERNAL', added.rejection.message);
      outcome = { kind: 'placed', commanderId: added.commanderId };
      return { ...added, state: closeEnrollmentIfDue(added.state, now) };
    };

    let written;
    try {
      written = await writeGalaxy(deps, galaxyId, null, apply, { attempts: 1 });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'CONFLICT') return { kind: 'raced' };
      throw error;
    }
    const done = outcome as Outcome;
    if (done.kind === 'full') return done;
    if (written.ok) {
      return {
        kind: done.kind,
        state: written.state,
        commanderId: done.commanderId,
        now: written.now,
      };
    }
    return {
      kind: done.kind,
      state: await loadGalaxy(deps.galaxies, galaxyId),
      commanderId: done.commanderId,
      now: deps.serverNow(),
    };
  };
}

/**
 * The galaxy to try: the oldest enrolling one with room that the account doesn't play in, or a
 * new one. Enrolling galaxies found full or past their window are closed on the way.
 */
async function chooseGalaxy(
  deps: ExpeditionDeps,
  account: PlayerAccount,
  logger: Logger,
): Promise<string> {
  const { galaxies, serverNow } = deps;
  let alreadyIn = false;
  for (const summary of await galaxies.summaries({ status: 'enrolling' })) {
    const now = serverNow();
    const room =
      Object.keys(summary.commanders).length < tuning.lifecycle.galaxyCapacity.value &&
      now < summary.enrollment.windowEndsAt;
    if (!room) {
      // Full or past its window, even if the account is in it: close it so the next one can open.
      await closeIfDue(deps, summary.galaxyId);
      continue;
    }
    if (playsIn(summary, account)) {
      alreadyIn = true;
      continue;
    }
    return summary.galaxyId;
  }
  const created = await createGalaxy(
    { galaxies, ...(deps.randomBytes === undefined ? {} : { randomBytes: deps.randomBytes }) },
    serverNow(),
    logger,
  );
  if (!created.created && playsIn(created.state, account)) {
    throw refuse(
      'CONFLICT',
      'ALREADY_IN_ENROLLING_GALAXY',
      'You already have a Commander in the galaxy that is enrolling. A new galaxy opens when it closes.',
    );
  }
  if (alreadyIn)
    logger.debug('expedition-skipped-own-galaxy', { galaxyId: created.state.galaxyId });
  return created.state.galaxyId;
}

/** Closes an enrolling galaxy that's full or past its window (AR-0094). Races are harmless. */
async function closeIfDue(deps: ExpeditionDeps, galaxyId: string): Promise<void> {
  try {
    await writeGalaxy(
      deps,
      galaxyId,
      null,
      // The write path closes it if it's due (AR-0094); saving stores that.
      (state, now) => ({ ok: true, state: closeEnrollmentIfDue(state, now), events: [] }),
      { attempts: 1 },
    );
  } catch (error) {
    if (!(error instanceof ApiError && error.code === 'CONFLICT')) throw error;
  }
}

async function loadGalaxy(galaxies: GalaxyStore<GalaxyState>, galaxyId: string) {
  const loaded = await galaxies.load(galaxyId);
  if (!loaded.ok) throw new ApiError('INTERNAL', `Galaxy ${galaxyId} vanished.`);
  return loaded.state;
}

/** Links the Commander to its account (AR-0024), retrying while the account changes. */
async function linkCommander(
  accounts: AccountStore,
  accountId: string,
  commander: { galaxyId: string; commanderId: string; joinedAt: number },
): Promise<void> {
  for (let attempt = 1; attempt <= tuning.engine.commandAttempts.value; attempt++) {
    const result = await accounts.addCommander(accountId, commander);
    if (result.ok) return;
    if (result.error.code === 'CONFLICT') continue;
    if (result.error.code === 'ALREADY_LINKED') return; // linked by a concurrent request
    throw new ApiError('INTERNAL', `Could not link the Commander: ${result.error.code}.`);
  }
  throw new ApiError('CONFLICT', 'Your account changed meanwhile. Try again.');
}
