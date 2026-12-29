// Creating galaxies against a real database (AR-0091): hidden seeds, pinned versions, a name and
// an enrollment window; one enrolling galaxy at a time, even when creators race; cheap summaries.

import {
  createGalaxyState,
  CURRENT_GENERATOR_VERSION,
  CURRENT_TEMPLATE_VERSION,
  galaxyIdFor,
  MS_PER_DAY,
  rootSeed,
  seedToHex,
  toRealMs,
  tuning,
  type GalaxyState,
  placedCommander,
} from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { createMemoryLogger } from '../logging/logger.js';
import { useTestApi } from '../testing/harness.js';
import { createGalaxy, galaxyNameOf, galaxySummary } from './galaxy-lifecycle.js';

const api = useTestApi();
const raw = () => api().database.db.collection('galaxies');

/** Empties the galaxies, so each test starts with none enrolling. */
async function noGalaxies(): Promise<void> {
  await raw().deleteMany({});
}

/** Counts the random bytes asked for, and serves the given ones first. */
function scriptedRandom(...served: Uint8Array[]) {
  const asked: number[] = [];
  const random = (size: number): Uint8Array => {
    asked.push(size);
    const next = served.shift();
    if (next !== undefined) return next;
    return Uint8Array.from({ length: size }, (_, i) => (i * 37 + asked.length * 11) % 256);
  };
  return { random, asked };
}

describe('creating a galaxy (AR-0091)', () => {
  it('makes an enrolling galaxy with a hidden seed, pinned versions, a name and a window', async () => {
    await noGalaxies();
    const now = api().clock.now();
    const logger = createMemoryLogger();
    const seedBytes = Uint8Array.from([0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 3, 255, 255, 255, 255]);
    const idBytes = new Uint8Array(16).fill(0xab);
    const { random } = scriptedRandom(seedBytes, idBytes);

    const { state, created } = await createGalaxy(
      { galaxies: api().galaxies, randomBytes: random },
      now,
      logger,
    );

    expect(created).toBe(true);
    // The seed comes from the secure source; the ID is a separate draw that says nothing of it.
    expect(state.seed).toEqual([1, 2, 3, 0xffffffff]);
    expect(state.galaxyId).toBe(`galaxy-${'ab'.repeat(16)}`);
    expect(state.galaxyId).not.toBe(galaxyIdFor(state.seed));
    expect(state.generatorVersion).toBe(CURRENT_GENERATOR_VERSION);
    expect(state.templateVersion).toBe(CURRENT_TEMPLATE_VERSION);
    expect(state.enrollment).toEqual({
      status: 'enrolling',
      windowEndsAt: now + toRealMs(tuning.lifecycle.enrollmentWindow.value),
    });
    expect(state.enrollment.windowEndsAt - now).toBe(21 * MS_PER_DAY);
    expect(state.commanders).toEqual({});
    expect(galaxyNameOf(state)).toMatch(/\S/);

    const loaded = await api().galaxies.load(state.galaxyId);
    expect(loaded).toEqual({ ok: true, state });
  });

  it('draws a different seed and ID each time from Node’s secure source', async () => {
    await noGalaxies();
    const first = await createGalaxy({ galaxies: api().galaxies }, api().clock.now(), api().logger);
    await raw().updateOne(
      { galaxyId: first.state.galaxyId },
      { $set: { 'enrollment.status': 'closed' } },
    );
    const second = await createGalaxy(
      { galaxies: api().galaxies },
      api().clock.now(),
      api().logger,
    );
    expect(second.created).toBe(true);
    expect(second.state.galaxyId).not.toBe(first.state.galaxyId);
    expect(second.state.seed).not.toEqual(first.state.seed);
  });

  it('never logs the seed', async () => {
    await noGalaxies();
    const logger = createMemoryLogger();
    const { state } = await createGalaxy({ galaxies: api().galaxies }, api().clock.now(), logger);
    const lines = JSON.stringify(logger.entries);
    expect(logger.entries.map((entry) => entry['msg'])).toContain('galaxy-created');
    expect(lines).toContain(state.galaxyId);
    expect(lines).not.toContain(seedToHex(state.seed));
    for (const word of state.seed) expect(lines).not.toContain(String(word));
  });

  it('answers the enrolling galaxy instead of making a second one', async () => {
    await noGalaxies();
    const now = api().clock.now();
    const first = await createGalaxy({ galaxies: api().galaxies }, now, api().logger);
    const again = await createGalaxy({ galaxies: api().galaxies }, now, api().logger);
    expect(again).toEqual({ state: first.state, created: false });
    expect(await raw().countDocuments()).toBe(1);
  });

  it('makes exactly one galaxy when many requests create at once (0096 Y3)', async () => {
    await noGalaxies();
    const now = api().clock.now();
    const results = await Promise.all(
      Array.from({ length: 12 }, () =>
        createGalaxy({ galaxies: api().galaxies }, now, api().logger),
      ),
    );
    expect(results.filter((result) => result.created)).toHaveLength(1);
    expect(new Set(results.map((result) => result.state.galaxyId)).size).toBe(1);
    expect(await raw().countDocuments()).toBe(1);
    expect(await raw().countDocuments({ 'enrollment.status': 'enrolling' })).toBe(1);
  });

  it('may create the next galaxy once the enrolling one has closed', async () => {
    await noGalaxies();
    const now = api().clock.now();
    const first = await createGalaxy({ galaxies: api().galaxies }, now, api().logger);
    const closed: GalaxyState = {
      ...first.state,
      enrollment: { ...first.state.enrollment, status: 'closed', closedAt: now },
    };
    const saved = await api().galaxies.save(closed, first.state.stateVersion);
    expect(saved.ok).toBe(true);
    const next = await createGalaxy({ galaxies: api().galaxies }, now, api().logger);
    expect(next.created).toBe(true);
    expect(next.state.galaxyId).not.toBe(first.state.galaxyId);
  });
});

describe('the one-enrolling-galaxy index', () => {
  it('exists, unique over enrolling galaxies only', async () => {
    const index = (await raw().indexes()).find((each) => each.name === 'one_enrolling_galaxy');
    expect(index?.unique).toBe(true);
    expect(index?.key).toEqual({ 'enrollment.status': 1 });
    expect(index?.['partialFilterExpression']).toEqual({ 'enrollment.status': 'enrolling' });
  });

  it('refuses a second enrolling galaxy, but not closed ones or a repeated ID', async () => {
    await noGalaxies();
    const now = api().clock.now();
    const enrolling = (n: number) => ({
      ...createGalaxyState(rootSeed(`enrolling-${n}`), 1, now),
      enrollment: { status: 'enrolling' as const, windowEndsAt: now + 1 },
    });
    const first = enrolling(1);
    expect((await api().galaxies.create(first)).ok).toBe(true);
    expect(await api().galaxies.create(enrolling(2))).toEqual({
      ok: false,
      error: { code: 'ENROLLING_EXISTS', galaxyId: enrolling(2).galaxyId },
    });
    expect(await api().galaxies.create(first)).toEqual({
      ok: false,
      error: { code: 'ALREADY_EXISTS', galaxyId: first.galaxyId },
    });
    for (const n of [3, 4]) {
      const closed = createGalaxyState(rootSeed(`closed-${n}`), 1, now);
      expect((await api().galaxies.create(closed)).ok).toBe(true);
    }
  });
});

describe('galaxy summaries', () => {
  it('lists galaxies oldest first, without the seed, filtered by status', async () => {
    await noGalaxies();
    const now = api().clock.now();
    const older = createGalaxyState(rootSeed('summary-old'), 1, now - 10);
    const created = await createGalaxy({ galaxies: api().galaxies }, now, api().logger);
    await api().galaxies.create(older);
    await api().galaxies.save(
      {
        ...created.state,
        commanders: { 'commander-x': placedCommander('commander-x', now) },
      },
      0,
    );

    const all = (await api().galaxies.summaries()).map((fields) => galaxySummary(fields, now));
    expect(all).toEqual([
      {
        galaxyId: older.galaxyId,
        name: galaxyNameOf(older),
        status: 'closed',
        commanderCount: 0,
        createdAt: now - 10,
        windowEndsAt: now - 10,
      },
      {
        galaxyId: created.state.galaxyId,
        name: galaxyNameOf(created.state),
        status: 'enrolling',
        commanderCount: 1,
        createdAt: now,
        windowEndsAt: created.state.enrollment.windowEndsAt,
      },
    ]);
    expect(JSON.stringify(all)).not.toContain(seedToHex(created.state.seed));
    expect(
      (await api().galaxies.summaries({ status: 'enrolling' })).map((s) => s.galaxyId),
    ).toEqual([created.state.galaxyId]);
    expect((await api().galaxies.summaries({ status: 'closed' })).map((s) => s.galaxyId)).toEqual([
      older.galaxyId,
    ]);
  });

  it('reads only the summary fields, never the whole galaxy', async () => {
    await noGalaxies();
    const now = api().clock.now();
    const galaxy = createGalaxyState(rootSeed('summary-fields'), 1, now);
    // A field a summary must not need: broken here, the summary still reads.
    await raw().insertOne({ ...galaxy, timers: 'not read' });
    const [fields] = await api().galaxies.summaries();
    expect(Object.keys(fields ?? {}).sort()).toEqual(
      ['commanders', 'createdAt', 'enrollment', 'galaxyId', 'seed', 'templateVersion'].sort(),
    );
  });

  it('leaves out galaxies stored before enrollment existed (version 3)', async () => {
    await noGalaxies();
    const { enrollment, ...current } = createGalaxyState(
      rootSeed('summary-v3'),
      1,
      api().clock.now(),
    );
    expect(enrollment.status).toBe('closed');
    const v3 = { ...current, schemaVersion: 3 };
    await raw().insertOne(v3);
    expect(await api().galaxies.summaries()).toEqual([]);
    // Loading it migrates it: closed since its start.
    const loaded = await api().galaxies.load(v3.galaxyId);
    expect(loaded.ok && loaded.state.enrollment.status).toBe('closed');
  });
});
