// The galaxy store against a real database (AR-0017): load, save, create, conflicts (including a
// real concurrent race), migration on read, and not found.

import {
  createGalaxyState,
  CURRENT_GENERATOR_VERSION,
  defineDocumentType,
  GalaxyStateV1Schema,
  migration,
  rootSeed,
  type GalaxyState,
} from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { DocumentValidationError } from '../database/collection.js';
import { useTestApi } from '../testing/harness.js';
import { createGalaxyStore, GALAXIES, galaxiesCollection } from './galaxies.js';

const api = useTestApi();
const store = () => createGalaxyStore(api().database.collection(GALAXIES));
const raw = () => api().database.db.collection('galaxies');

let counter = 0;
/** A fresh, valid galaxy with a unique seed. */
function newGalaxy(): GalaxyState {
  counter += 1;
  return createGalaxyState(
    rootSeed(`store-test-${counter}`),
    CURRENT_GENERATOR_VERSION,
    api().clock.now(),
  );
}

/** A changed copy, as a command would produce. */
function advanced(state: GalaxyState, by: number): GalaxyState {
  return { ...state, advancedTo: state.advancedTo + by, sequence: state.sequence + 1 };
}

describe('galaxy store', () => {
  it('creates the galaxyId unique index at startup', async () => {
    const indexes = await raw().indexes();
    const unique = indexes.find((index) => index.name === 'galaxyId_unique');
    expect(unique?.unique).toBe(true);
    expect(unique?.key).toEqual({ galaxyId: 1 });
  });

  it('creates and loads a galaxy', async () => {
    const galaxy = newGalaxy();
    expect(await store().create(galaxy)).toEqual({ ok: true, state: galaxy });
    expect(await store().load(galaxy.galaxyId)).toEqual({ ok: true, state: galaxy });
  });

  it('refuses to create a galaxy twice', async () => {
    const galaxy = newGalaxy();
    await store().create(galaxy);
    expect(await store().create(galaxy)).toEqual({
      ok: false,
      error: { code: 'ALREADY_EXISTS', galaxyId: galaxy.galaxyId },
    });
  });

  it('refuses to create an invalid galaxy', async () => {
    const bad = { ...newGalaxy(), sequence: -1 };
    await expect(store().create(bad)).rejects.toThrow(DocumentValidationError);
    expect(await raw().countDocuments({ galaxyId: bad.galaxyId })).toBe(0);
  });

  it('returns NOT_FOUND for an unknown galaxy, on load and on save', async () => {
    const missing = newGalaxy();
    const notFound = { ok: false, error: { code: 'NOT_FOUND', galaxyId: missing.galaxyId } };
    expect(await store().load(missing.galaxyId)).toEqual(notFound);
    expect(await store().save(missing, 0)).toEqual(notFound);
  });

  it('saves from the loaded version and increments it', async () => {
    const galaxy = newGalaxy();
    await store().create(galaxy);
    const first = await store().save(advanced(galaxy, 1000), 0);
    expect(first.ok && first.state.stateVersion).toBe(1);
    const second = first.ok ? await store().save(advanced(first.state, 1000), 1) : first;
    expect(second.ok && second.state.stateVersion).toBe(2);
    const loaded = await store().load(galaxy.galaxyId);
    expect(loaded.ok && loaded.state).toEqual(second.ok && second.state);
    expect(loaded.ok && loaded.state.advancedTo).toBe(galaxy.advancedTo + 2000);
  });

  it('returns CONFLICT for a stale version and changes nothing', async () => {
    const galaxy = newGalaxy();
    await store().create(galaxy);
    const saved = await store().save(advanced(galaxy, 1000), 0);
    expect(saved.ok).toBe(true);
    const stale = await store().save(advanced(galaxy, 5000), 0);
    expect(stale).toEqual({
      ok: false,
      error: { code: 'CONFLICT', galaxyId: galaxy.galaxyId, expectedVersion: 0, storedVersion: 1 },
    });
    const loaded = await store().load(galaxy.galaxyId);
    expect(loaded.ok && loaded.state).toEqual(saved.ok && saved.state);
  });

  it('lets exactly one of two concurrent saves from the same version win', async () => {
    const galaxy = newGalaxy();
    await store().create(galaxy);
    const a = advanced(galaxy, 1000);
    const b = advanced(galaxy, 2000);
    const results = await Promise.all([store().save(a, 0), store().save(b, 0)]);
    const winners = results.filter((r) => r.ok);
    const losers = results.filter((r) => !r.ok);
    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(1);
    expect(!losers[0]?.ok && losers[0]?.error.code).toBe('CONFLICT');
    const loaded = await store().load(galaxy.galaxyId);
    expect(loaded.ok && loaded.state).toEqual(winners[0]?.ok && winners[0].state);
  });

  it('lets exactly one of many concurrent saves win', async () => {
    const galaxy = newGalaxy();
    await store().create(galaxy);
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) => store().save(advanced(galaxy, (i + 1) * 1000), 0)),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.error.code === 'CONFLICT')).toHaveLength(9);
    const loaded = await store().load(galaxy.galaxyId);
    expect(loaded.ok && loaded.state.stateVersion).toBe(1);
  });

  it('never changes the generator version on save', async () => {
    const galaxy = newGalaxy();
    await store().create(galaxy);
    const changed = { ...advanced(galaxy, 1000), generatorVersion: galaxy.generatorVersion + 1 };
    expect(await store().save(changed, 0)).toEqual({
      ok: false,
      error: {
        code: 'GENERATOR_VERSION_CHANGED',
        galaxyId: galaxy.galaxyId,
        storedGeneratorVersion: galaxy.generatorVersion,
        attemptedGeneratorVersion: galaxy.generatorVersion + 1,
      },
    });
    const loaded = await store().load(galaxy.galaxyId);
    expect(loaded.ok && loaded.state).toEqual(galaxy);
  });

  it('turns a corrupt stored galaxy into a typed error', async () => {
    const galaxy = newGalaxy();
    await raw().insertOne({ ...galaxy, timers: 'not a list' });
    await expect(store().load(galaxy.galaxyId)).rejects.toThrow(DocumentValidationError);
  });
});

describe('galaxy store migration on read', () => {
  // A stand-in version 2 that adds a field, so the store's migration path runs for real.
  const GalaxyStateV2Schema = GalaxyStateV1Schema.extend({
    schemaVersion: z.literal(2),
    notes: z.array(z.string()),
  });
  const GALAXY_V2 = defineDocumentType({
    name: 'galaxy',
    currentVersion: 2,
    current: GalaxyStateV2Schema,
    versions: { 1: GalaxyStateV1Schema, 2: GalaxyStateV2Schema },
    migrations: {
      1: migration(GalaxyStateV1Schema, GalaxyStateV2Schema, (doc) => ({
        ...doc,
        schemaVersion: 2 as const,
        notes: [],
      })),
    },
  });
  const v2Store = () => createGalaxyStore(api().database.collection(galaxiesCollection(GALAXY_V2)));

  it('loads an old-format document migrated, and stores the new format on the next save', async () => {
    const old = newGalaxy();
    await raw().insertOne({ ...old });

    const loaded = await v2Store().load(old.galaxyId);
    expect(loaded.ok && loaded.state).toEqual({ ...old, schemaVersion: 2, notes: [] });
    // Reading doesn't rewrite the document.
    expect((await raw().findOne({ galaxyId: old.galaxyId }))?.schemaVersion).toBe(1);

    if (!loaded.ok) throw new Error('expected the galaxy to load');
    const saved = await v2Store().save({ ...loaded.state, notes: ['first'] }, 0);
    expect(saved.ok).toBe(true);
    const stored = await raw().findOne({ galaxyId: old.galaxyId }, { projection: { _id: 0 } });
    expect(stored).toEqual({ ...old, schemaVersion: 2, notes: ['first'], stateVersion: 1 });
  });
});
