// The artifact framework (AR-0137; 0100 S6): artifacts validate per kind, transfers copy, and
// artifacts belong to the civilization, so they survive succession.
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  createGalaxyState,
  GalaxyStateSchema,
  placedCommander,
  type GalaxyState,
} from '../galaxy/index.js';
import { artifactById, artifactsOf, copyArtifact, makeArtifact } from './artifacts.js';
import { ARTIFACT_PAYLOADS } from './payloads.js';
import { ARTIFACT_REGISTRY } from './game.js';
import { artifactKind, createArtifactRegistry, type ArtifactRegistry } from './registry.js';
import { ArtifactSchema } from './schema.js';
import { artifactsPart } from './view.js';

const NOW = 1_767_225_600_000; // 2026-01-01

const RouteSchema = z.strictObject({ from: z.string(), to: z.string(), hours: z.number() });
const received: string[] = [];
const registry: ArtifactRegistry = createArtifactRegistry([
  artifactKind({
    kind: 'route',
    payload: RouteSchema,
    title: (p) => `Route: ${p.from} to ${p.to}`,
    received: (state, owner, p) => {
      received.push(`${owner}:${p.from}-${p.to}`);
      return state;
    },
  }),
  artifactKind({
    kind: 'process',
    payload: z.strictObject({ behavior: z.string() }),
    title: (p) => `Process: ${p.behavior}`,
  }),
]);

function galaxy(): GalaxyState {
  const state = createGalaxyState([1, 2, 3, 4], 1, NOW);
  return {
    ...state,
    commanders: { a: placedCommander('a', NOW), b: placedCommander('b', NOW) },
  };
}

const route = { from: 'ARC-1', to: 'ARC-2', hours: 3 };

describe('artifacts (0100 S6)', () => {
  it('validate their payload per kind', () => {
    const state = galaxy();
    const made = makeArtifact(state, registry, {
      kind: 'route',
      owner: 'a',
      payload: route,
      activity: 'plot-course',
      now: NOW,
    });
    expect(made.artifact).toMatchObject({
      id: 'artifact-0',
      kind: 'route',
      owner: 'a',
      payload: route,
      source: { type: 'made', activity: 'plot-course' },
    });
    expect(() =>
      makeArtifact(state, registry, {
        kind: 'route',
        owner: 'a',
        payload: { from: 'ARC-1' },
        activity: 'plot-course',
        now: NOW,
      }),
    ).toThrow();
    expect(() =>
      makeArtifact(state, registry, {
        kind: 'ship-design',
        owner: 'a',
        payload: {},
        activity: 'design',
        now: NOW,
      }),
    ).toThrow(/No ship-design artifacts yet/);
  });

  it('are checked per kind when the state is read', () => {
    const artifact = {
      id: 'artifact-0',
      kind: 'signature-profile',
      owner: 'a',
      payload: { material: 'iron-ore', worldType: 'rocky', hits: 1 },
      createdAt: NOW,
      source: { type: 'made', activity: 'core-sample' },
    };
    expect(ArtifactSchema.safeParse(artifact).success).toBe(true);
    expect(
      ArtifactSchema.safeParse({ ...artifact, payload: { material: 'iron-ore' } }).success,
    ).toBe(false);
    // A kind no epic has declared yet is refused.
    expect(ArtifactSchema.safeParse({ ...artifact, kind: 'ship-design' }).success).toBe(false);
    expect(ArtifactSchema.safeParse({ ...artifact, kind: 'spaceship' }).success).toBe(false);
    expect(GalaxyStateSchema.parse(galaxy()).artifacts).toEqual({});
  });

  it('copy on transfer: the original stays, the receiver gets their own', () => {
    received.length = 0;
    const made = makeArtifact(galaxy(), registry, {
      kind: 'route',
      owner: 'a',
      payload: route,
      activity: 'plot-course',
      now: NOW,
    });
    const copied = copyArtifact(made.state, registry, made.artifact.id, 'b', NOW + 1000);
    expect(artifactById(copied.state, made.artifact.id)).toEqual(made.artifact);
    expect(copied.artifact).toMatchObject({
      kind: 'route',
      owner: 'b',
      payload: route,
      createdAt: NOW + 1000,
      source: { type: 'copied', artifactId: made.artifact.id, from: 'a' },
    });
    expect(copied.artifact.id).not.toBe(made.artifact.id);
    expect(artifactsOf(copied.state, 'a')).toHaveLength(1);
    expect(artifactsOf(copied.state, 'b')).toHaveLength(1);
    expect(received).toEqual(['b:ARC-1-ARC-2']);
    // The copy can be passed on again; copying to its own holder is refused.
    const again = copyArtifact(copied.state, registry, copied.artifact.id, 'a', NOW + 2000);
    expect(artifactsOf(again.state, 'a')).toHaveLength(2);
    expect(() => copyArtifact(again.state, registry, copied.artifact.id, 'b', NOW)).toThrow();
    expect(() => copyArtifact(again.state, registry, 'artifact-99', 'b', NOW)).toThrow();
  });

  it('belong to the civilization, so a succession keeps them', () => {
    // Succession (E23) passes command to the next individual under the same Commander ID, which
    // names the civilization; artifacts are held by that ID, never by an individual.
    const made = makeArtifact(galaxy(), registry, {
      kind: 'process',
      owner: 'a',
      payload: { behavior: 'high-yield' },
      activity: 'refinery-puzzle',
      now: NOW,
    });
    const commander = made.state.commanders.a;
    if (commander === undefined) throw new Error('no Commander a');
    const succeeded = {
      ...made.state,
      commanders: { ...made.state.commanders, a: { ...commander, lastActivityAt: NOW + 5000 } },
    };
    expect(artifactsOf(succeeded, 'a')).toEqual([made.artifact]);
    expect(made.artifact).not.toHaveProperty('holder');
  });

  it('list in the view, oldest first, with their titles', () => {
    let state = galaxy();
    for (const [kind, payload] of [
      ['route', route],
      ['process', { behavior: 'clean' }],
    ] as const) {
      state = makeArtifact(state, registry, {
        kind,
        owner: 'a',
        payload,
        activity: 'x',
        now: NOW,
      }).state;
    }
    expect(artifactsPart(state, 'a', registry).map((a) => a.title)).toEqual([
      'Route: ARC-1 to ARC-2',
      'Process: clean',
    ]);
    expect(artifactsPart(state, 'b', registry)).toEqual([]);
  });

  it('register each kind once, with the payload schema the state checks', () => {
    expect(() =>
      createArtifactRegistry([
        artifactKind({ kind: 'route', payload: RouteSchema, title: () => 'x' }),
        artifactKind({ kind: 'route', payload: RouteSchema, title: () => 'y' }),
      ]),
    ).toThrow(/twice/);
    for (const kind of ARTIFACT_REGISTRY.kinds) {
      expect(ARTIFACT_REGISTRY.get(kind)?.payload).toBe(ARTIFACT_PAYLOADS[kind]);
    }
    expect(Object.keys(ARTIFACT_PAYLOADS).sort()).toEqual([...ARTIFACT_REGISTRY.kinds].sort());
  });
});
