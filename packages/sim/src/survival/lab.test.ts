// The pathogen puzzle (AR-0170; 0078 98d): candidates, lab tests, naming, and the artifacts.
import { describe, expect, it } from 'vitest';
import { artifactsOf, copyArtifact } from '../artifacts/artifacts.js';
import { ARTIFACT_REGISTRY } from '../artifacts/game.js';
import type { GalaxyState } from '../galaxy/index.js';
import { gameRules } from '../rules/index.js';
import {
  advance,
  departmentsGalaxy,
  must,
  send,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { MS_PER_DAY } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { candidates, presentingSymptom, remainingCandidates, trialDoses } from './lab.js';
import { storesOf } from './manifest.js';
import { medicineOf } from './medicine.js';
import { LAB_TESTS, type ExposureSource, type Outbreak } from './outbreaks-schema.js';
import { outbreakDoses, outbreaksOf, startOutbreak, treatmentDoses } from './outbreaks.js';
import { holdsProfile, holdsProtocol, PATHOGEN_PROFILE } from './pathogen-artifacts.js';
import { galaxyPathogenTraits, pathogenTraits } from './pathogen-traits.js';
import { galaxyPathogens, type Pathogen } from './pathogens.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};

const task = (kind: string, params: Record<string, unknown>) => ({
  type: 'start-task',
  kind,
  params,
});

/** Advances past the Commander's last running task. */
function finish(state: GalaxyState) {
  const end = Math.max(...(state.tasks['a']?.running ?? []).map((t) => t.endsAt));
  return { ...advance(world, state, end + 1), end: end + 1 };
}

/** A Commander here and present for a month. */
function present(seed: string): GalaxyState {
  const state = departmentsGalaxy(seed, ['a']);
  const a = state.commanders['a'];
  if (a === undefined) throw new Error('no commander');
  return {
    ...state,
    commanders: {
      ...state.commanders,
      a: { ...a, lastVisitAt: T0 + 30 * MS_PER_DAY, returnedAt: T0 - MS_PER_DAY },
    },
  };
}

/** An outbreak of a pathogen by a source it can come by, and the outbreak itself. */
function sick(state: GalaxyState, pathogen: Pathogen, owner = 'a') {
  const source = pathogenTraits(state, pathogen).spreadsBy[0] as ExposureSource;
  const started = startOutbreak(state, owner, pathogen, source, T0).state;
  const outbreak = outbreaksOf(started, owner).list.at(-1) as Outbreak;
  return { state: started, outbreak };
}

/** The pathogen (of the galaxy's first few) whose outbreak leaves the most candidates. */
function hardest(state: GalaxyState): Pathogen {
  let best: { pathogen: Pathogen; count: number } | undefined;
  for (const pathogen of galaxyPathogens(state)) {
    const { state: s, outbreak } = sick(state, pathogen);
    const count = candidates(s, 'a', outbreak).length;
    if (best === undefined || count > best.count) best = { pathogen, count };
  }
  if (best === undefined) throw new Error('no pathogens');
  return best.pathogen;
}

const current = (state: GalaxyState, id: string) =>
  outbreaksOf(state, 'a').list.find((o) => o.id === id) as Outbreak;

describe('pathogen traits (0078 98e)', () => {
  it('are seeded per galaxy and stable', () => {
    const a = galaxyPathogenTraits(departmentsGalaxy('traits-1', ['a']));
    expect(galaxyPathogenTraits(departmentsGalaxy('traits-1', ['a']))).toEqual(a);
    expect(galaxyPathogenTraits(departmentsGalaxy('traits-2', ['a']))).not.toEqual(a);
    for (const t of a) {
      expect(t.symptoms).toHaveLength(2);
      expect(t.spreadsBy).toHaveLength(4);
      expect(Object.keys(t.signatures).sort()).toEqual([...LAB_TESTS].sort());
    }
  });
});

describe('the candidate list (0078 98d)', () => {
  it('is narrowed for free by the symptom and the source, and always holds the pathogen', () => {
    for (const seed of ['cand-1', 'cand-2', 'cand-3', 'cand-4']) {
      const base = departmentsGalaxy(seed, ['a']);
      for (const pathogen of galaxyPathogens(base)) {
        const { state, outbreak } = sick(base, pathogen);
        const list = candidates(state, 'a', outbreak);
        const symptom = presentingSymptom(state, 'a', outbreak);
        expect(list.map((t) => t.pathogenId)).toContain(pathogen.id);
        expect(list.length).toBeLessThanOrEqual(tuning.survival.outbreaks.value.pathogens.perType);
        for (const t of list) {
          expect(t.type).toBe(pathogen.type);
          expect(t.symptoms).toContain(symptom);
          expect(t.spreadsBy).toContain(outbreak.source);
        }
      }
    }
  });
});

describe('lab tests (0078 98d)', () => {
  it('read the pathogen’s signature and rule out the candidates that read differently', () => {
    const base = present('lab-tests');
    const { state, outbreak } = sick(base, hardest(base));
    expect(candidates(state, 'a', outbreak).length).toBeGreaterThan(1);
    let next = state;
    let now = T0;
    const medpacs = storesOf(state, 'a').medpacs;
    for (const test of LAB_TESTS) {
      const done = finish(
        must(world, next, task('lab-test', { outbreakId: outbreak.id, test }), now).state,
      );
      next = done.state;
      now = done.end;
      const readout = done.events.find((e) => e.kind === 'task-completed')?.data as {
        readouts: { result: string; remaining: string[] };
      };
      const truth = pathogenTraits(
        next,
        galaxyPathogens(next).find((p) => p.id === outbreak.pathogenId) as Pathogen,
      );
      expect(readout.readouts.result).toBe(truth.signatures[test]);
      expect(readout.readouts.remaining).toContain(outbreak.pathogenId);
      for (const id of readout.readouts.remaining) {
        const t = galaxyPathogenTraits(next).find((x) => x.pathogenId === id);
        expect(t?.signatures[test]).toBe(truth.signatures[test]);
      }
      const again = send(world, next, task('lab-test', { outbreakId: outbreak.id, test }), now);
      expect(again.ok || again.rejection.message).toMatch(/is done already\.$/);
    }
    const spent = Object.values(tuning.survival.lab.value.tests).reduce((n, t) => n + t.medpacs, 0);
    expect(storesOf(next, 'a').medpacs).toBe(medpacs - spent);
    // Every test run: what's left reads the same on all of them.
    const left = remainingCandidates(next, 'a', current(next, outbreak.id));
    expect(left).toContain(outbreak.pathogenId);
  }, 120_000);
});

describe('naming the pathogen (0078 98d)', () => {
  it('a wrong guess costs only the trial and rules the candidate out', () => {
    const base = present('trial-wrong');
    const { state, outbreak } = sick(base, hardest(base));
    const wrong = candidates(state, 'a', outbreak).find(
      (t) => t.pathogenId !== outbreak.pathogenId,
    );
    if (wrong === undefined) throw new Error('only one candidate');
    const medpacs = storesOf(state, 'a').medpacs;
    const done = finish(
      must(
        world,
        state,
        task('treatment-trial', { outbreakId: outbreak.id, pathogenId: wrong.pathogenId }),
        T0,
      ).state,
    );
    expect(storesOf(done.state, 'a').medpacs).toBe(medpacs - trialDoses(state, 'a'));
    const after = current(done.state, outbreak.id);
    expect(after.lab).toMatchObject({ identified: false, ruledOut: [wrong.pathogenId] });
    expect(after.step).toBe(outbreak.step);
    expect(artifactsOf(done.state, 'a')).toEqual([]);
    const again = send(
      world,
      done.state,
      task('treatment-trial', { outbreakId: outbreak.id, pathogenId: wrong.pathogenId }),
      done.end,
    );
    expect(again.ok || again.rejection.message).toBe(`${wrong.pathogenId} is ruled out already.`);
    const stranger = galaxyPathogens(state).find((p) => p.type !== wrong.type) as Pathogen;
    const off = send(
      world,
      done.state,
      task('treatment-trial', { outbreakId: outbreak.id, pathogenId: stranger.id }),
      done.end,
    );
    expect(off.ok || off.rejection.message).toBe(`${stranger.id} isn't one of the candidates.`);
  }, 60_000);

  it('a correct name makes a Pathogen Profile and cuts treatment research sharply', () => {
    const base = present('trial-right');
    const pathogen = hardest(base);
    const { state, outbreak } = sick(base, pathogen);
    const research = task('research-treatment', { type: pathogen.type });
    const length = (s: GalaxyState, at: number) => {
      const started = must(world, s, research, at).state;
      const t = started.tasks['a']?.running.find((x) => x.kind === 'research-treatment');
      return (t?.endsAt ?? 0) - (t?.startedAt ?? 0);
    };
    const slow = length(state, T0);
    const named = finish(
      must(
        world,
        state,
        task('treatment-trial', { outbreakId: outbreak.id, pathogenId: pathogen.id }),
        T0,
      ).state,
    );
    expect(named.events.some((e) => e.kind === 'pathogen-identified')).toBe(true);
    expect(holdsProfile(named.state, 'a', pathogen.id)).toBe(true);
    expect(holdsProtocol(named.state, 'a', pathogen.id)).toBe(false);
    expect(current(named.state, outbreak.id).lab.identified).toBe(true);
    expect(remainingCandidates(named.state, 'a', current(named.state, outbreak.id))).toEqual([
      pathogen.id,
    ]);
    const fast = length(named.state, named.end);
    expect(fast / slow).toBeCloseTo(tuning.survival.lab.value.identifiedResearch, 1);
    // Identified already: nothing left to test.
    const more = send(
      world,
      named.state,
      task('lab-test', { outbreakId: outbreak.id, test: 'stain' }),
      named.end,
    );
    expect(more.ok || more.rejection.message).toBe('Its pathogen is identified already.');
  }, 60_000);
});

describe('the Treatment Protocol (0078 98d)', () => {
  it('comes with research and needs fewer doses of the matching treatment', () => {
    const base = present('protocol');
    const pathogen = galaxyPathogens(base)[0] as Pathogen;
    const { state, outbreak } = sick(base, pathogen);
    const named = finish(
      must(
        world,
        state,
        task('treatment-trial', { outbreakId: outbreak.id, pathogenId: pathogen.id }),
        T0,
      ).state,
    );
    const researched = finish(
      must(world, named.state, task('research-treatment', { type: pathogen.type }), named.end)
        .state,
    );
    expect(medicineOf(researched.state, 'a').researched).toContain(pathogen.type);
    expect(holdsProtocol(researched.state, 'a', pathogen.id)).toBe(true);
    const full = outbreakDoses(researched.state, 'a');
    const targeted = treatmentDoses(researched.state, 'a', pathogen.id);
    expect(targeted).toEqual({
      doses: Math.ceil(full * tuning.survival.lab.value.targetedDoses),
      targeted: true,
    });
    expect(treatmentDoses(researched.state, 'a', 'pathogen-999')).toEqual({
      doses: full,
      targeted: false,
    });
  }, 60_000);

  it('is made at once when the type is researched before the pathogen is named', () => {
    const base = present('protocol-direct');
    const pathogen = galaxyPathogens(base)[1] as Pathogen;
    const { state, outbreak } = sick(base, pathogen);
    const ready = {
      ...state,
      medicine: { a: { ...medicineOf(state, 'a'), researched: [pathogen.type] } },
    };
    const named = finish(
      must(
        world,
        ready,
        task('treatment-trial', { outbreakId: outbreak.id, pathogenId: pathogen.id }),
        T0,
      ).state,
    );
    expect(holdsProtocol(named.state, 'a', pathogen.id)).toBe(true);
  }, 60_000);
});

describe('a Pathogen Profile as an artifact (0078 98d, 0100 S6)', () => {
  it('names later outbreaks of it at once, and a copy names the receiver’s', () => {
    const base = departmentsGalaxy('profile-copy', ['a', 'b']);
    const pathogen = galaxyPathogens(base)[2] as Pathogen;
    const { state, outbreak } = sick(base, pathogen);
    const named = finish(
      must(
        world,
        state,
        task('treatment-trial', { outbreakId: outbreak.id, pathogenId: pathogen.id }),
        T0,
      ).state,
    );
    // B falls sick with it too, then receives A's profile.
    const bSick = sick(named.state, pathogen, 'b');
    expect(bSick.outbreak.lab.identified).toBe(false);
    const profile = artifactsOf(bSick.state, 'a').find((x) => x.kind === PATHOGEN_PROFILE);
    if (profile === undefined) throw new Error('no profile');
    const copied = copyArtifact(bSick.state, ARTIFACT_REGISTRY, profile.id, 'b', named.end);
    expect(outbreaksOf(copied.state, 'b').list[0]?.lab.identified).toBe(true);
    // And a fresh outbreak of it among A's crew starts identified.
    const later = startOutbreak(named.state, 'a', pathogen, outbreak.source, named.end).state;
    expect(outbreaksOf(later, 'a').list.every((o) => o.lab.identified)).toBe(true);
  }, 60_000);
});

describe('solvability (rule 11)', () => {
  it('every outbreak can be named: lab tests and trials always reach the pathogen', () => {
    for (const seed of ['solve-1', 'solve-2', 'solve-3']) {
      const base = departmentsGalaxy(seed, ['a']);
      for (const pathogen of galaxyPathogens(base)) {
        const { state, outbreak } = sick(base, pathogen);
        const truth = pathogenTraits(state, pathogen);
        // With every result in, trials through what's left reach it within the candidate count.
        const tested: Outbreak = {
          ...outbreak,
          lab: { ...outbreak.lab, results: { ...truth.signatures } },
        };
        const left = remainingCandidates(state, 'a', tested);
        expect(left).toContain(pathogen.id);
        expect(left.length).toBeLessThanOrEqual(candidates(state, 'a', outbreak).length);
      }
    }
  });
});
