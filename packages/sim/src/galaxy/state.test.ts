import { describe, expect, it } from 'vitest';
import { withoutKey } from '../testing/without-key.js';
import { DOCUMENT_TYPES } from '../documents.js';
import { startingFavor } from '../favor/index.js';
import { CURRENT_GENERATOR_VERSION, GENERATORS } from '../generators/index.js';
import { rootSeed } from '../seed/index.js';
import { checkMigrationChain, migrate } from '../storage/index.js';
import { CURRENT_TEMPLATE_VERSION } from '../text/index.js';
import { MS_PER_DAY, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import {
  closeEnrollmentIfDue,
  createEnrollingGalaxy,
  createGalaxyState,
  hasRoom,
  EntityIdSchema,
  placedCommander,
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
      schemaVersion: GALAXY_DOCUMENT.currentVersion,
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
      eventLogs: {},
      departments: {},
      milestones: {},
      tasks: {},
      favor: {},
      civilizations: {},
      history: [],
      knowledge: {},
      artifacts: {},
      scans: {},
      nutrillium: {},
      vessels: {},
      jumpDrives: {},
      residualOre: {},
      stockpiles: {},
      faces: {},
      refinery: {},
      stores: {},
      passengers: {},
      hunting: {},
      injuries: {},
      outbreaks: {},
      medicine: {},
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
        'eventLogs',
        'departments',
        'tasks',
        'milestones',
        'favor',
        'civilizations',
        'history',
        'knowledge',
        'artifacts',
        'scans',
        'nutrillium',
        'vessels',
        'jumpDrives',
        'residualOre',
        'stockpiles',
        'faces',
        'refinery',
        'stores',
        'passengers',
        'hunting',
        'injuries',
        'outbreaks',
        'medicine',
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
      fromVersion: GALAXY_DOCUMENT.currentVersion,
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
        schemaVersion: GALAXY_DOCUMENT.currentVersion,
        templateVersion: 1,
        enrollment: { status: 'closed', windowEndsAt: NOW, closedAt: NOW },
      },
    });
  });

  it('migrates a version 24 galaxy to version 25, with no stored Nutrillium (AR-0146)', () => {
    const v24 = withoutKey(createGalaxyState(seed, 1, NOW), 'nutrillium');
    const migrated = migrate(GALAXY_DOCUMENT, { ...v24, schemaVersion: 24 });
    expect(migrated).toEqual({
      ok: true,
      fromVersion: 24,
      value: { ...v24, schemaVersion: GALAXY_DOCUMENT.currentVersion, nutrillium: {} },
    });
  });

  it('migrates a version 25 galaxy to version 26, every vessel where it arrived (AR-0148)', () => {
    const v25 = withoutKey(createGalaxyState(seed, 1, NOW), 'vessels');
    const migrated = migrate(GALAXY_DOCUMENT, { ...v25, schemaVersion: 25 });
    expect(migrated).toEqual({
      ok: true,
      fromVersion: 25,
      value: { ...v25, schemaVersion: GALAXY_DOCUMENT.currentVersion, vessels: {} },
    });
  });

  it('migrates a version 26 galaxy to version 27, every drive as it arrived (AR-0149)', () => {
    const v26 = withoutKey(createGalaxyState(seed, 1, NOW), 'jumpDrives');
    const migrated = migrate(GALAXY_DOCUMENT, { ...v26, schemaVersion: 26 });
    expect(migrated).toEqual({
      ok: true,
      fromVersion: 26,
      value: { ...v26, schemaVersion: GALAXY_DOCUMENT.currentVersion, jumpDrives: {} },
    });
  });

  it('migrates a version 27 galaxy to version 28, every system at its residual ore floor (AR-0151)', () => {
    const v27 = withoutKey(createGalaxyState(seed, 1, NOW), 'residualOre');
    const migrated = migrate(GALAXY_DOCUMENT, { ...v27, schemaVersion: 27 });
    expect(migrated).toEqual({
      ok: true,
      fromVersion: 27,
      value: { ...v27, schemaVersion: GALAXY_DOCUMENT.currentVersion, residualOre: {} },
    });
  });

  it('migrates a version 30 galaxy to version 31, with no refinery records (AR-0158)', () => {
    const v30 = withoutKey(
      withoutKey(
        withoutKey(
          withoutKey(
            withoutKey(
              withoutKey(withoutKey(createGalaxyState(seed, 1, NOW), 'medicine'), 'outbreaks'),
              'injuries',
            ),
            'hunting',
          ),
          'passengers',
        ),
        'stores',
      ),
      'refinery',
    );
    const migrated = migrate(GALAXY_DOCUMENT, { ...v30, schemaVersion: 30 });
    expect(migrated).toEqual({
      ok: true,
      fromVersion: 30,
      value: {
        ...v30,
        schemaVersion: GALAXY_DOCUMENT.currentVersion,
        refinery: {},
        stores: {},
        passengers: {},
        hunting: {},
        injuries: {},
        outbreaks: {},
        medicine: {},
      },
    });
  });

  it('migrates a version 31 galaxy to version 32, with no ship stores stored (AR-0163)', () => {
    const v31 = withoutKey(
      withoutKey(
        withoutKey(
          withoutKey(
            withoutKey(withoutKey(createGalaxyState(seed, 1, NOW), 'medicine'), 'outbreaks'),
            'injuries',
          ),
          'hunting',
        ),
        'passengers',
      ),
      'stores',
    );
    const migrated = migrate(GALAXY_DOCUMENT, { ...v31, schemaVersion: 31 });
    expect(migrated).toEqual({
      ok: true,
      fromVersion: 31,
      value: {
        ...v31,
        schemaVersion: GALAXY_DOCUMENT.currentVersion,
        stores: {},
        passengers: {},
        hunting: {},
        injuries: {},
        outbreaks: {},
        medicine: {},
      },
    });
  });

  it('migrates a version 38 galaxy to version 39, the lab knowing nothing yet (AR-0170)', () => {
    const v39 = createGalaxyState(seed, 1, NOW);
    const outbreak = {
      id: 'outbreak-1',
      pathogenId: 'pathogen-1',
      step: 2,
      source: 'hunting' as const,
      startedAt: NOW,
      held: false,
      timerId: null,
      changesAt: NOW,
    };
    const migrated = migrate(GALAXY_DOCUMENT, {
      ...v39,
      schemaVersion: 38,
      outbreaks: { 'commander-0': { nextId: 2, list: [outbreak] } },
    });
    expect(migrated).toEqual({
      ok: true,
      fromVersion: 38,
      value: {
        ...v39,
        outbreaks: {
          'commander-0': {
            nextId: 2,
            list: [{ ...outbreak, lab: { results: {}, ruledOut: [], identified: false } }],
          },
        },
      },
    });
  });

  it('migrates a version 37 galaxy to version 38, no treatments researched (AR-0169)', () => {
    const v37 = withoutKey(createGalaxyState(seed, 1, NOW), 'medicine');
    const migrated = migrate(GALAXY_DOCUMENT, { ...v37, schemaVersion: 37 });
    expect(migrated).toEqual({
      ok: true,
      fromVersion: 37,
      value: { ...v37, schemaVersion: GALAXY_DOCUMENT.currentVersion, medicine: {} },
    });
  });

  it('migrates a version 36 galaxy to version 37, no outbreaks (AR-0168)', () => {
    const v36 = withoutKey(withoutKey(createGalaxyState(seed, 1, NOW), 'medicine'), 'outbreaks');
    const migrated = migrate(GALAXY_DOCUMENT, { ...v36, schemaVersion: 36 });
    expect(migrated).toEqual({
      ok: true,
      fromVersion: 36,
      value: { ...v36, schemaVersion: GALAXY_DOCUMENT.currentVersion, outbreaks: {}, medicine: {} },
    });
  });

  it('migrates a version 35 galaxy to version 36, no one injured (AR-0167)', () => {
    const v35 = withoutKey(
      withoutKey(withoutKey(createGalaxyState(seed, 1, NOW), 'medicine'), 'outbreaks'),
      'injuries',
    );
    const migrated = migrate(GALAXY_DOCUMENT, { ...v35, schemaVersion: 35 });
    expect(migrated).toEqual({
      ok: true,
      fromVersion: 35,
      value: {
        ...v35,
        schemaVersion: GALAXY_DOCUMENT.currentVersion,
        injuries: {},
        outbreaks: {},
        medicine: {},
      },
    });
  });

  it('migrates a version 34 galaxy to version 35, no species known (AR-0166)', () => {
    const v34 = withoutKey(
      withoutKey(
        withoutKey(withoutKey(createGalaxyState(seed, 1, NOW), 'medicine'), 'outbreaks'),
        'injuries',
      ),
      'hunting',
    );
    const migrated = migrate(GALAXY_DOCUMENT, { ...v34, schemaVersion: 34 });
    expect(migrated).toEqual({
      ok: true,
      fromVersion: 34,
      value: {
        ...v34,
        schemaVersion: GALAXY_DOCUMENT.currentVersion,
        hunting: {},
        injuries: {},
        outbreaks: {},
        medicine: {},
      },
    });
  });

  it('migrates a version 33 galaxy to version 34, every passenger asleep (AR-0165)', () => {
    const v33 = withoutKey(
      withoutKey(
        withoutKey(
          withoutKey(withoutKey(createGalaxyState(seed, 1, NOW), 'medicine'), 'outbreaks'),
          'injuries',
        ),
        'hunting',
      ),
      'passengers',
    );
    const migrated = migrate(GALAXY_DOCUMENT, { ...v33, schemaVersion: 33 });
    expect(migrated).toEqual({
      ok: true,
      fromVersion: 33,
      value: {
        ...v33,
        schemaVersion: GALAXY_DOCUMENT.currentVersion,
        passengers: {},
        hunting: {},
        injuries: {},
        outbreaks: {},
        medicine: {},
      },
    });
  });

  it('migrates a version 32 galaxy to version 33, rationing off (AR-0164)', () => {
    const v33 = withoutKey(
      withoutKey(
        withoutKey(
          withoutKey(withoutKey(createGalaxyState(seed, 1, NOW), 'medicine'), 'outbreaks'),
          'injuries',
        ),
        'hunting',
      ),
      'passengers',
    );
    const stores = {
      food: 1000,
      water: 1,
      oxygen: 1,
      nitrogen: 1,
      medpacs: 2,
      credits: 3,
      asOf: NOW,
    };
    const migrated = migrate(GALAXY_DOCUMENT, {
      ...v33,
      schemaVersion: 32,
      stores: { 'commander-0': stores },
    });
    expect(migrated).toEqual({
      ok: true,
      fromVersion: 32,
      value: {
        ...v33,
        schemaVersion: GALAXY_DOCUMENT.currentVersion,
        stores: { 'commander-0': { ...stores, rationing: false } },
        passengers: {},
        hunting: {},
        injuries: {},
        outbreaks: {},
        medicine: {},
      },
    });
  });

  it('migrates a version 29 galaxy to version 30, every deposit full (AR-0155)', () => {
    const v29 = withoutKey(createGalaxyState(seed, 1, NOW), 'faces');
    const migrated = migrate(GALAXY_DOCUMENT, { ...v29, schemaVersion: 29 });
    expect(migrated).toEqual({
      ok: true,
      fromVersion: 29,
      value: { ...v29, schemaVersion: GALAXY_DOCUMENT.currentVersion, faces: {} },
    });
  });

  it('migrates a version 28 galaxy to version 29, with no stockpiles (AR-0154)', () => {
    const v28 = withoutKey(createGalaxyState(seed, 1, NOW), 'stockpiles');
    const migrated = migrate(GALAXY_DOCUMENT, { ...v28, schemaVersion: 28 });
    expect(migrated).toEqual({
      ok: true,
      fromVersion: 28,
      value: { ...v28, schemaVersion: GALAXY_DOCUMENT.currentVersion, stockpiles: {} },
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
        schemaVersion: GALAXY_DOCUMENT.currentVersion,
        enrollment: { status: 'closed', windowEndsAt: NOW + 5, closedAt: NOW + 5 },
      },
    });
  });
});

describe('Commanders in version 5 (AR-0092)', () => {
  const withCommanders = (): GalaxyState => ({
    ...createGalaxyState(seed, 1, NOW),
    advancedTo: NOW + 100,
    commanders: {
      a: placedCommander('a', NOW),
      b: { ...placedCommander('b', NOW), status: 'ownerless', ownerlessSince: NOW + 50 },
    },
  });

  it('migrates version 4 Commanders: status from ownership, times at the latest known', () => {
    const current = withCommanders();
    const v4 = {
      ...current,
      schemaVersion: 4,
      commanders: {
        a: { id: 'a', joinedAt: NOW },
        b: { id: 'b', joinedAt: NOW, ownerlessSince: NOW + 50 },
      },
    };
    const at = { lastActivityAt: NOW + 100, lastVisitAt: NOW + 100 };
    expect(migrate(GALAXY_DOCUMENT, v4)).toEqual({
      ok: true,
      fromVersion: 4,
      value: {
        ...current,
        commanders: {
          a: { ...current.commanders['a'], ...at },
          b: { ...current.commanders['b'], ...at },
        },
        // Version 7 gives both Commanders their departments: nine heads each; version 9 a
        // departure timer for each head.
        sequence: 36,
        departments: { a: expect.any(Object), b: expect.any(Object) },
        // Version 10: Expedition for each, awarded when they joined.
        milestones: { a: { awarded: [{ number: 1, at: NOW }], closed: 0 }, b: expect.any(Object) },
        // Version 12: starting favor, set when each joined.
        favor: { a: startingFavor(NOW), b: startingFavor(NOW) },
        timers: expect.any(Array),
      },
    });
  });

  it('places a Commander directly: active, no account or region, times at its arrival', () => {
    expect(placedCommander('a', NOW)).toEqual({
      id: 'a',
      joinedAt: NOW,
      status: 'active',
      lastActivityAt: NOW,
      lastVisitAt: NOW,
    });
  });

  it('checks the account ID and the region', () => {
    const state = withCommanders();
    const a = placedCommander('a', NOW);
    const parse = (commander: object) =>
      GalaxyStateSchema.safeParse({ ...state, commanders: { a: commander } }).success;
    expect(parse({ ...a, accountId: `account-${'0'.repeat(32)}` })).toBe(true);
    expect(parse({ ...a, accountId: 'someone' })).toBe(false);
    expect(parse({ ...a, start: { regionIndex: 25, arrivalSystemId: 's-1' } })).toBe(true);
    for (const regionIndex of [0, 26, 1.5]) {
      expect(parse({ ...a, start: { regionIndex, arrivalSystemId: 's-1' } })).toBe(false);
    }
    expect(parse({ ...a, status: 'gone' })).toBe(false);
  });
});

describe('enrollment (AR-0091)', () => {
  const galaxyId = `galaxy-${'ab'.repeat(16)}`;
  const enrolling = createEnrollingGalaxy({ seed, galaxyId, generatorVersion: 1, now: NOW });
  const full = (): GalaxyState => ({
    ...enrolling,
    commanders: Object.fromEntries(
      Array.from({ length: tuning.lifecycle.galaxyCapacity.value }, (_, i) => [
        `c-${i}`,
        placedCommander(`c-${i}`, NOW),
      ]),
    ),
  });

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

  it('has room while enrolling, under capacity and inside its window', () => {
    const windowEndsAt = enrolling.enrollment.windowEndsAt;
    expect(hasRoom(enrolling, NOW)).toBe(true);
    expect(hasRoom(enrolling, windowEndsAt - 1)).toBe(true);
    expect(hasRoom(enrolling, windowEndsAt)).toBe(false);
    expect(hasRoom(full(), NOW)).toBe(false);
    expect(hasRoom(closeEnrollmentIfDue(full(), NOW), NOW)).toBe(false);
  });

  it('closes at capacity, counting every Commander ever placed', () => {
    const closed = closeEnrollmentIfDue(full(), NOW + 7);
    expect(closed.enrollment).toEqual({
      status: 'closed',
      windowEndsAt: enrolling.enrollment.windowEndsAt,
      closedAt: NOW + 7,
    });
    const ownerless = full();
    const first = Object.keys(ownerless.commanders)[0] ?? '';
    const gone = {
      ...ownerless,
      commanders: {
        ...ownerless.commanders,
        [first]: {
          ...placedCommander(first, NOW),
          status: 'ownerless' as const,
          ownerlessSince: NOW,
        },
      },
    };
    expect(closeEnrollmentIfDue(gone, NOW).enrollment.status).toBe('closed');
  });

  it('closes at the window end, dated then, and stays closed', () => {
    const windowEndsAt = enrolling.enrollment.windowEndsAt;
    expect(closeEnrollmentIfDue(enrolling, windowEndsAt - 1)).toBe(enrolling);
    const late = closeEnrollmentIfDue(enrolling, windowEndsAt + 5 * MS_PER_DAY);
    expect(late.enrollment).toEqual({ status: 'closed', windowEndsAt, closedAt: windowEndsAt });
    expect(closeEnrollmentIfDue(late, windowEndsAt + 9 * MS_PER_DAY)).toBe(late);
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
