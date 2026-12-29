import { describe, expect, it } from 'vitest';
import { withoutKey } from '../testing/without-key.js';
import { DOCUMENT_TYPES } from '../documents.js';
import { CURRENT_GENERATOR_VERSION, GENERATORS } from '../generators/index.js';
import { rootSeed } from '../seed/index.js';
import { checkMigrationChain, migrate } from '../storage/index.js';
import { CURRENT_TEMPLATE_VERSION } from '../text/index.js';
import { MS_PER_DAY, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import {
  createEnrollingGalaxy,
  createGalaxyState,
  EntityIdSchema,
  GALAXY_DOCUMENT,
  galaxyIdFor,
  GalaxyStateSchema,
  nextId,
  type GalaxyState,
} from './index.js';

const NOW = 1_767_225_600_000;
const seed = rootSeed('state-model');

describe('a new galaxy state', () => {
  const state = createGalaxyState(seed, CURRENT_GENERATOR_VERSION, NOW);

  it('is valid and empty', () => {
    expect(GalaxyStateSchema.safeParse(state).success).toBe(true);
    expect(state).toEqual({
      schemaVersion: 4,
      generatorVersion: 1,
      templateVersion: CURRENT_TEMPLATE_VERSION,
      galaxyId: galaxyIdFor(seed),
      seed: [...seed],
      createdAt: NOW,
      advancedTo: NOW,
      stateVersion: 0,
      sequence: 0,
      commanders: {},
      changes: {},
      timers: [],
      enrollment: { status: 'closed', windowEndsAt: NOW, closedAt: NOW },
    });
  });

  it('round-trips through JSON unchanged', () => {
    const json = JSON.stringify(state);
    const back = GalaxyStateSchema.parse(JSON.parse(json));
    expect(back).toEqual(state);
    expect(JSON.stringify(back)).toBe(json);
  });

  it('starts the state version at 0', () => {
    expect(state.stateVersion).toBe(0);
  });

  it('selects its generator from the recorded version', () => {
    const result = GENERATORS.generatorFor(state.generatorVersion);
    expect(result.ok && result.generator.version).toBe(CURRENT_GENERATOR_VERSION);
  });

  it('is the same for the same inputs', () => {
    expect(createGalaxyState(seed, 1, NOW)).toEqual(state);
    expect(createGalaxyState(rootSeed('other'), 1, NOW).galaxyId).not.toBe(state.galaxyId);
  });

  it('rejects invalid inputs', () => {
    expect(() => createGalaxyState(seed, 0, NOW)).toThrow();
    expect(() => createGalaxyState(seed, 1, NOW + 0.5)).toThrow();
  });
});

describe('what is stored', () => {
  it('holds no generated content: only these fields exist', () => {
    // Adding a field here is a deliberate decision: it must be player-caused or not generatable (rule 6).
    expect(Object.keys(GalaxyStateSchema.shape).sort()).toEqual(
      [
        'advancedTo',
        'changes',
        'commanders',
        'createdAt',
        'galaxyId',
        'generatorVersion',
        'schemaVersion',
        'seed',
        'sequence',
        'stateVersion',
        'templateVersion',
        'timers',
        'enrollment',
      ].sort(),
    );
  });

  it('is plain data with integer timestamps', () => {
    const state = createGalaxyState(seed, 1, NOW);
    const check = (value: unknown): void => {
      if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) return;
      expect(Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype).toBe(true);
      Object.values(value as object).forEach(check);
    };
    check(state);
    expect(Number.isInteger(state.createdAt)).toBe(true);
  });

  it('rejects a bad state version, sequence or galaxy ID', () => {
    const state = createGalaxyState(seed, 1, NOW);
    expect(GalaxyStateSchema.safeParse({ ...state, stateVersion: -1 }).success).toBe(false);
    expect(GalaxyStateSchema.safeParse({ ...state, sequence: 1.5 }).success).toBe(false);
    expect(GalaxyStateSchema.safeParse({ ...state, galaxyId: 'galaxy-1' }).success).toBe(false);
  });
});

describe('deterministic IDs', () => {
  const run = (): string[] => {
    let state: GalaxyState = createGalaxyState(seed, 1, NOW);
    const ids: string[] = [];
    for (const prefix of ['timer', 'change', 'timer', 'fleet-group', 'event']) {
      const next = nextId(state, prefix);
      ids.push(next.id);
      state = next.state;
    }
    return ids;
  };

  it('gives the same IDs for the same operations', () => {
    expect(run()).toEqual(['timer-0', 'change-1', 'timer-2', 'fleet-group-3', 'event-4']);
    expect(run()).toEqual(run());
  });

  it('advances the sequence without changing the input state', () => {
    const state = createGalaxyState(seed, 1, NOW);
    const next = nextId(state, 'timer');
    expect(state.sequence).toBe(0);
    expect(next.state.sequence).toBe(1);
    expect(EntityIdSchema.safeParse(next.id).success).toBe(true);
  });

  it('rejects bad prefixes', () => {
    const state = createGalaxyState(seed, 1, NOW);
    for (const bad of ['', 'Timer', 'timer_1', '1timer', 'timer-']) {
      expect(() => nextId(state, bad), bad).toThrow();
    }
  });
});

describe('the galaxy document type', () => {
  it('is registered with a complete migration chain', () => {
    expect(DOCUMENT_TYPES).toContain(GALAXY_DOCUMENT);
    expect(checkMigrationChain(GALAXY_DOCUMENT)).toEqual([]);
  });

  it('loads a stored galaxy through migrate', () => {
    const state = createGalaxyState(seed, 1, NOW);
    expect(migrate(GALAXY_DOCUMENT, JSON.parse(JSON.stringify(state)))).toEqual({
      ok: true,
      fromVersion: 4,
      value: state,
    });
  });

  it('migrates a version 2 galaxy to version 3, pinning template version 1 (AR-0063)', () => {
    const v3 = withoutKey(createGalaxyState(seed, 1, NOW), 'enrollment');
    const v2 = withoutKey(v3, 'templateVersion');
    const migrated = migrate(GALAXY_DOCUMENT, { ...v2, schemaVersion: 2 });
    expect(migrated).toEqual({
      ok: true,
      fromVersion: 2,
      value: {
        ...v2,
        schemaVersion: 4,
        templateVersion: 1,
        enrollment: { status: 'closed', windowEndsAt: NOW, closedAt: NOW },
      },
    });
  });

  it('migrates a version 3 galaxy to version 4, closed since its start (AR-0091)', () => {
    const v3 = withoutKey(createGalaxyState(seed, 1, NOW + 5), 'enrollment');
    const migrated = migrate(GALAXY_DOCUMENT, { ...v3, schemaVersion: 3 });
    expect(migrated).toEqual({
      ok: true,
      fromVersion: 3,
      value: {
        ...v3,
        schemaVersion: 4,
        enrollment: { status: 'closed', windowEndsAt: NOW + 5, closedAt: NOW + 5 },
      },
    });
  });
});

describe('enrollment (AR-0091)', () => {
  const galaxyId = `galaxy-${'ab'.repeat(16)}`;
  const enrolling = createEnrollingGalaxy({ seed, galaxyId, generatorVersion: 1, now: NOW });

  it('opens a galaxy made by Begin Expedition for one enrollment window', () => {
    expect(enrolling.enrollment).toEqual({
      status: 'enrolling',
      windowEndsAt: NOW + toRealMs(tuning.lifecycle.enrollmentWindow.value),
    });
    expect(enrolling.enrollment.windowEndsAt - NOW).toBe(21 * MS_PER_DAY);
    expect(enrolling.commanders).toEqual({});
    expect(enrolling.templateVersion).toBe(CURRENT_TEMPLATE_VERSION);
  });

  it('keeps the ID it is given, not one derived from the seed', () => {
    expect(enrolling.galaxyId).toBe(galaxyId);
    expect(enrolling.galaxyId).not.toBe(galaxyIdFor(seed));
    expect(() =>
      createEnrollingGalaxy({ seed, galaxyId: 'galaxy-1', generatorVersion: 1, now: NOW }),
    ).toThrow();
  });

  it('closes everything else from the start', () => {
    expect(createGalaxyState(seed, 1, NOW).enrollment.status).toBe('closed');
  });

  it('pins a given template version', () => {
    const pinned = createEnrollingGalaxy({
      seed,
      galaxyId,
      generatorVersion: 1,
      templateVersion: 3,
      now: NOW,
    });
    expect(pinned.templateVersion).toBe(3);
  });
});

describe('the pinned template version (AR-0063, 0093)', () => {
  it('is the current one for a new galaxy, or the one given', () => {
    expect(createGalaxyState(seed, 1, NOW).templateVersion).toBe(CURRENT_TEMPLATE_VERSION);
    expect(createGalaxyState(seed, 1, NOW, { templateVersion: 7 }).templateVersion).toBe(7);
  });

  it('must be a positive whole number', () => {
    for (const bad of [0, -1, 1.5, '1']) {
      expect(() => createGalaxyState(seed, 1, NOW, { templateVersion: bad as number })).toThrow();
    }
  });
});
