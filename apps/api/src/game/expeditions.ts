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
  closeEnrollmentIfDue,
  GENERATORS,
  hasRoom,
  tuning,
  usedRegions,
  type CommandResult,
  type ExpeditionRefusal,
  type GalaxyState,
} from '@astral-reach/sim';
import type { ServerNow } from '../clock.js';
import { termsOutdated, mustAcceptTerms } from '../auth/age-gate.js';
import { ApiError } from '../http/errors.js';
import type { Logger } from '../logging/logger.js';
import type { AccountStore, PlayerAccount } from '../stores/accounts.js';
import type { GalaxyStore } from '../stores/galaxies.js';
import { createGalaxy } from './galaxy-lifecycle.js';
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

/** Refuses an account that can't begin an expedition (0052 85d, 0053). */
export function checkRequirements(account: PlayerAccount, termsVersion: string): void {
  // The age gate: every account passed it on creation (`ageCheck` is always adult).
  if (mustAcceptTerms(account, termsVersion)) throw termsOutdated();
  const verified =
    account.emailVerified ||
    account.identities.google !== undefined ||
    account.identities.discord !== undefined;
  if (!verified) {
    throw refuse(
      'NOT_ALLOWED',
      'EMAIL_NOT_VERIFIED',
      'Verify your email, or sign in with Google or Discord, before you begin an expedition.',
    );
  }
}

/** Places the account's new Commander, links it, and answers where. */
export async function beginExpedition(
  deps: ExpeditionDeps,
  account: PlayerAccount,
  logger: Logger,
): Promise<Expedition> {
  const { galaxies, accounts, serverNow } = deps;
  const randomInt = deps.randomInt ?? ((max: number) => secureRandomInt(max));
  const arrivalSystemOf = deps.arrivalSystemOf ?? generatedArrivalSystem;
  checkRequirements(account, deps.termsVersion);

  const linked = new Set(account.commanders.map((commander) => commander.galaxyId));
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
  const attempts = tuning.lifecycle.joinAttempts.value;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    const galaxyId = await chooseGalaxy(deps, linked, logger);

    // What this attempt did, set by `apply` (which runs once per load).
    let outcome: Outcome = { kind: 'full' };
    const apply = (state: GalaxyState, now: number): CommandResult => {
      const mine = Object.values(state.commanders).find((c) => c.accountId === account.accountId);
      if (mine !== undefined) {
        outcome = { kind: 'found', commanderId: mine.id };
        return { ok: false, rejection: { code: 'CONFLICT', message: 'Already placed.' } };
      }
      if (!hasRoom(state, now)) {
        outcome = { kind: 'full' };
        const closed = closeEnrollmentIfDue(state, now);
        return closed === state
          ? { ok: false, rejection: { code: 'CONFLICT', message: 'No room.' } }
          : { ok: true, state: closed, events: [] };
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
      if (!added.ok) return added;
      outcome = { kind: 'placed', commanderId: added.commanderId };
      return { ...added, state: closeEnrollmentIfDue(added.state, now) };
    };

    let written;
    try {
      written = await writeGalaxy(deps, galaxyId, null, apply, { attempts: 1 });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'CONFLICT') continue; // raced: go again
      throw error;
    }
    const done = outcome as Outcome;
    if (done.kind === 'full') continue; // closed (or found closed): choose again

    const state = written.ok ? written.state : await loadGalaxy(galaxies, galaxyId);
    const now = written.ok ? written.now : serverNow();
    await linkCommander(accounts, account.accountId, {
      galaxyId,
      commanderId: done.commanderId,
      joinedAt: state.commanders[done.commanderId]?.joinedAt ?? now,
    });
    logger.info(done.kind === 'placed' ? 'expedition-begun' : 'expedition-relinked', {
      accountId: account.accountId,
      galaxyId,
      commanderId: done.commanderId,
      regionIndex: state.commanders[done.commanderId]?.start?.regionIndex ?? null,
      commanderCount: Object.keys(state.commanders).length,
      status: state.enrollment.status,
      attempt,
    });
    return { state, commanderId: done.commanderId, now, placed: done.kind === 'placed' };
  }
  throw new ApiError('CONFLICT', 'Galaxies are filling fast right now. Try again in a moment.');
}

/**
 * The galaxy to try: the oldest enrolling one with room that the account isn't in yet, or a new
 * one. Enrolling galaxies found full or past their window are closed on the way.
 */
async function chooseGalaxy(
  deps: ExpeditionDeps,
  linked: ReadonlySet<string>,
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
    if (linked.has(summary.galaxyId)) {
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
  if (!created.created && linked.has(created.state.galaxyId)) {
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
      (state, now) => {
        const closed = closeEnrollmentIfDue(state, now);
        return closed === state
          ? { ok: false, rejection: { code: 'CONFLICT', message: 'Not due.' } }
          : { ok: true, state: closed, events: [] };
      },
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
    if (result.error.code === 'COMMANDER_IN_GALAXY') return; // linked by a concurrent request
    throw new ApiError('INTERNAL', `Could not link the Commander: ${result.error.code}.`);
  }
  throw new ApiError('CONFLICT', 'Your account changed meanwhile. Try again.');
}
