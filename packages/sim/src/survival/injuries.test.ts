// Injuries (AR-0167; 0041 79c, 79i, 0042 80i).
import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../commands/index.js';
import { departmentsOf } from '../departments/access.js';
import type { DepartmentId } from '../departments/schema.js';
import type { GalaxyState } from '../galaxy/index.js';
import { addNutrillium } from '../nutrillium/index.js';
import { gameRules } from '../rules/index.js';
import {
  advance,
  departmentsGalaxy,
  must,
  send,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { MS_PER_DAY, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { awakeHeadcount } from './food.js';
import {
  CREW_INJURED_EVENT,
  INJURIES_HEALED_EVENT,
  INJURIES_WORSENED_EVENT,
  INJURY_DEATHS_EVENT,
  injure,
  injuredCount,
  injuriesOf,
  medpacsFor,
} from './injuries.js';
import { HUNT_INJURY_HOOKS, INCIDENT_INJURY_HOOKS } from './injury-hooks.js';
import { storesOf, withStores } from './manifest.js';
import type { InjurySeverity } from './injuries-schema.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};
const t = tuning.survival.injuries.value;
const span = (severity: InjurySeverity) => toRealMs(t.untreated[severity]);
const HOUR = MS_PER_DAY / 24;

const crewOf = (state: GalaxyState, department: DepartmentId) =>
  departmentsOf(state, 'a')?.[department].crew ?? 0;

function hurt(seed: string, count: number, severity: InjurySeverity, department: DepartmentId) {
  const state = departmentsGalaxy(seed, ['a']);
  const before = crewOf(state, department);
  const done = injure(state, 'a', { count, severity, cause: 'landing', department }, T0);
  return { ...done, before, start: state };
}

const kinds = (events: readonly GameEvent[]) => events.map((e) => e.kind);

describe('injuries (0041 79c)', () => {
  it('takes injured crew out of their department, but they still eat', () => {
    const { state, injured, events, before, start } = hurt('inj-out', 3, 'minor', 'tactical');
    expect(injured).toBe(3);
    expect(crewOf(state, 'tactical')).toBe(before - 3);
    expect(injuredCount(state, 'a')).toBe(3);
    expect(awakeHeadcount(state, 'a')).toBe(awakeHeadcount(start, 'a'));
    expect(events[0]).toMatchObject({
      kind: CREW_INJURED_EVENT,
      data: { department: 'tactical', count: 3, severity: 'minor', cause: 'landing' },
    });
  });

  it('never injures more crew than there are, spilling over to the largest departments', () => {
    const state = departmentsGalaxy('inj-spill', ['a']);
    const tactical = crewOf(state, 'tactical');
    const done = injure(
      state,
      'a',
      { count: tactical + 2, severity: 'minor', cause: 'landing', department: 'tactical' },
      T0,
    );
    expect(done.injured).toBe(tactical + 2);
    expect(crewOf(done.state, 'tactical')).toBe(0);
    expect(injuriesOf(done.state, 'a').list.length).toBeGreaterThan(1);
  });

  it('heals minor injuries on their own', () => {
    const { state, before } = hurt('inj-minor', 2, 'minor', 'science');
    const later = advance(world, state, T0 + span('minor') + 1);
    expect(kinds(later.events)).toContain(INJURIES_HEALED_EVENT);
    expect(crewOf(later.state, 'science')).toBe(before);
    expect(injuredCount(later.state, 'a')).toBe(0);
  });

  it('worsens untreated serious injuries to critical, then some die and the rest pull through', () => {
    const { state, before, start } = hurt('inj-serious', 4, 'serious', 'mining-and-refining');
    const worse = advance(world, state, T0 + span('serious') + 1);
    expect(kinds(worse.events)).toContain(INJURIES_WORSENED_EVENT);
    expect(injuriesOf(worse.state, 'a').list[0]?.severity).toBe('critical');
    const end = T0 + span('serious') + span('critical') + span('minor') + 2;
    const after = advance(world, worse.state, end);
    const deaths = after.events.find((e) => e.kind === INJURY_DEATHS_EVENT)?.data as {
      died: number;
      survivors: number;
    };
    expect(deaths).toEqual(expect.objectContaining({ died: 2, survivors: 2 }));
    expect(kinds(after.events)).toContain(INJURIES_HEALED_EVENT);
    // The dead don't come back; the survivors do.
    expect(crewOf(after.state, 'mining-and-refining')).toBe(before - 2);
    expect(awakeHeadcount(after.state, 'a')).toBe(awakeHeadcount(start, 'a') - 2);
  });

  it('kills no one offline but the critical share, and every course ends within a day', () => {
    let state = departmentsGalaxy('inj-offline', ['a']);
    const start = awakeHeadcount(state, 'a');
    for (const [severity, department] of [
      ['minor', 'science'],
      ['serious', 'tactical'],
      ['critical', 'engineering'],
    ] as const) {
      state = injure(state, 'a', { count: 3, severity, cause: 'landing', department }, T0).state;
    }
    const weeks = advance(world, state, T0 + MS_PER_DAY);
    const died = weeks.events
      .filter((e) => e.kind === INJURY_DEATHS_EVENT)
      .reduce((sum, e) => sum + (e.data as { died: number }).died, 0);
    // Serious → critical and critical each lose half (rounded): 2 each.
    expect(died).toBe(4);
    expect(injuredCount(weeks.state, 'a')).toBe(0);
    expect(awakeHeadcount(weeks.state, 'a')).toBe(start - died);
  }, 60_000);
});

describe('treatment (0041 79h, 0102 N1)', () => {
  const treat = (injuryId: string, boost?: 'bloom-field-medicine') => ({
    type: 'start-task',
    kind: 'treat-injuries',
    params: boost === undefined ? { injuryId } : { injuryId, boost },
  });

  it('takes a Medpac a person and heals them, whatever the severity, with no deaths', () => {
    const { state, before } = hurt('inj-treat', 3, 'critical', 'tactical');
    const id = injuriesOf(state, 'a').list[0]?.id ?? '';
    const medpacs = storesOf(state, 'a').medpacs;
    const started = must(world, state, treat(id), T0);
    expect(storesOf(started.state, 'a').medpacs).toBe(medpacs - medpacsFor(3, false));
    expect(medpacsFor(3, false)).toBe(3);
    // Medical can't start the same treatment twice.
    const twice = send(world, started.state, treat(id), T0);
    expect(twice.ok || twice.rejection.message).toBe('Medical is treating them already.');
    const healed = advance(world, started.state, T0 + 2 * MS_PER_DAY);
    expect(kinds(healed.events)).not.toContain(INJURY_DEATHS_EVENT);
    expect(kinds(healed.events)).toContain(INJURIES_HEALED_EVENT);
    expect(crewOf(healed.state, 'tactical')).toBe(before);
  }, 60_000);

  it('needs the Medpacs in the stores', () => {
    const { state } = hurt('inj-none', 2, 'serious', 'science');
    const id = injuriesOf(state, 'a').list[0]?.id ?? '';
    const empty = withStores(state, 'a', { ...storesOf(state, 'a'), medpacs: 0 });
    const refused = send(world, empty, treat(id), T0);
    expect(refused.ok).toBe(false);
    const gone = send(world, state, treat('injury-99'), T0);
    expect(gone.ok || gone.rejection.message).toBe('There is no such injury.');
  });

  it('heals faster with Field Medicine and stretches the Medpacs', () => {
    const plain = hurt('inj-bloom', 4, 'serious', 'science');
    const id = injuriesOf(plain.state, 'a').list[0]?.id ?? '';
    const withBloom = addNutrillium(plain.state, 'a', 'nt-3', 5, T0).state;
    const healsAt = (s: GalaxyState, boost?: 'bloom-field-medicine') => {
      const started = must(world, s, treat(id, boost), T0).state;
      const end = Math.max(...(started.tasks['a']?.running ?? []).map((r) => r.endsAt));
      const treated = advance(world, started, end + 1).state;
      return {
        at: injuriesOf(treated, 'a').list[0]?.changesAt ?? 0,
        end,
        medpacs: storesOf(s, 'a').medpacs - storesOf(started, 'a').medpacs,
      };
    };
    const slow = healsAt(withBloom);
    const fast = healsAt(withBloom, 'bloom-field-medicine');
    expect(fast.medpacs).toBe(medpacsFor(4, true));
    expect(fast.medpacs).toBeLessThan(slow.medpacs);
    expect(fast.at - fast.end).toBeLessThan(slow.at - slow.end);
    expect(fast.at - fast.end).toBeCloseTo(toRealMs(t.treatedHeal) * t.fieldMedicine.time, -2);
  }, 60_000);
});

describe('where injuries come from (0041 79c)', () => {
  it('hurts Engineering in containment incidents', () => {
    const state = departmentsGalaxy('inj-incident', ['a']);
    const before = crewOf(state, 'engineering');
    const hit = INCIDENT_INJURY_HOOKS.injured(state, 'a', 2, T0);
    expect(crewOf(hit, 'engineering')).toBe(before - 2);
    expect(injuriesOf(hit, 'a').list[0]).toMatchObject({
      cause: 'containment-incident',
      severity: t.incidentSeverity,
    });
  });

  it('poisons anyone with toxic meat (minor) and lets prey wound the Hunting party (serious)', () => {
    const state = departmentsGalaxy('inj-hunt', ['a']);
    const poisoned = HUNT_INJURY_HOOKS.poisoned(state, 'a', { speciesId: 'x', count: 3 }, T0);
    expect(injuriesOf(poisoned.state, 'a').list.map((i) => i.severity)).toEqual(
      injuriesOf(poisoned.state, 'a').list.map(() => 'minor'),
    );
    expect(injuredCount(poisoned.state, 'a')).toBe(3);
    const wounded = HUNT_INJURY_HOOKS.wounded(state, 'a', { speciesId: 'x', count: 1 }, T0);
    expect(injuriesOf(wounded.state, 'a').list[0]).toMatchObject({
      department: 'hunting',
      severity: 'serious',
      cause: 'hunting',
    });
  });

  it('runs every course to its end within a day of real time per injury, never waiting forever', () => {
    // The longest untreated course: serious → critical → minor → healed.
    expect(span('serious') + span('critical') + span('minor')).toBeLessThan(24 * HOUR);
  });
});
