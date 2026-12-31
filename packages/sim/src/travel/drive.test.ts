// The jump drive (AR-0149; 0056 38f, 38g, 0066): damaged parts block upgrades and jumps; each stage
// needs its milestone, an Engineering level and (from E15) materials; the range follows the stage.
import { describe, expect, it } from 'vitest';
import { applyAction } from '../actions/index.js';
import { DEV_ACTIONS } from '../dev/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { gameRules } from '../rules/index.js';
import { cargoOf } from '../materials/index.js';
import { MATERIAL_IDS } from '../space/materials.js';
import { localStarChart } from '../survey/star-chart.js';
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
import {
  ALWAYS_DAMAGED,
  JUMP_DRIVE_PARTS,
  JUMP_DRIVE_RANGE,
  jumpDriveOf,
  jumpDriveRepaired,
  jumpRange,
  stageMilestone,
  withJumpDrive,
} from './drive.js';
import { jumpDriveView } from './drive-view.js';
import { VESSEL_LOCATION } from './vessel.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};
const upgrade = { type: 'start-task', kind: 'upgrade-jump-drive', params: {} };

function dev(state: GalaxyState, action: Record<string, unknown>): GalaxyState {
  const done = applyAction(DEV_ACTIONS, state, { commanderId: 'a', ...action }, { now: T0 });
  if (!done.ok) throw new Error(done.rejection.message);
  return done.state;
}

function withEngineering(state: GalaxyState, level: number): GalaxyState {
  const own = state.departments['a'];
  if (own === undefined) throw new Error('no departments');
  return {
    ...state,
    departments: {
      ...state.departments,
      a: { ...own, engineering: { ...own.engineering, level } },
    },
  };
}

describe('the jump drive as it arrives (0056 38a, 38b, 38g)', () => {
  it('is at stage 1 with the always-damaged parts, and can’t be upgraded until repaired', () => {
    const state = departmentsGalaxy('drive-arrival', ['a']);
    expect(jumpDriveOf(state, 'a')).toEqual({ stage: 1, damaged: [...ALWAYS_DAMAGED] });
    expect(jumpDriveRepaired(state, 'a')).toBe(false);
    expect(jumpRange(state, 'a')).toBe(15);
    const refused = send(world, state, upgrade, T0);
    expect(refused.ok || refused.rejection.message).toBe('Repair the jump drive first.');
  }, 30_000);

  it('repairs part by part, or all at once, with the dev action', () => {
    let state = departmentsGalaxy('drive-repair', ['a']);
    state = dev(state, { type: 'repair-dev-jump-drive', part: 'navigation-calibration' });
    expect(jumpDriveOf(state, 'a').damaged).toEqual(['containment-chamber']);
    const twice = applyAction(
      DEV_ACTIONS,
      state,
      { type: 'repair-dev-jump-drive', commanderId: 'a', part: 'navigation-calibration' },
      { now: T0 },
    );
    expect(twice.ok ? null : twice.rejection.code).toBe('CONFLICT');
    state = dev(state, { type: 'repair-dev-jump-drive' });
    expect(jumpDriveRepaired(state, 'a')).toBe(true);
  }, 30_000);
});

describe('upgrading the drive (0056 38f, 0066)', () => {
  it('needs the milestone, then the Engineering level; then the range follows the stage', () => {
    let state = dev(departmentsGalaxy('drive-upgrade', ['a']), { type: 'repair-dev-jump-drive' });
    const early = send(world, state, upgrade, T0);
    expect(early.ok || early.rejection.message).toBe('Stage 2 needs milestone 5 (Small Colony).');

    state = dev(state, { type: 'grant-dev-milestone', number: 5 });
    const unskilled = send(world, state, upgrade, T0);
    expect(unskilled.ok || unskilled.rejection.message).toBe('Stage 2 needs Engineering level 2.');

    state = withEngineering(state, 2);
    // The upgrade takes its materials from the cargo hold (AR-0154), and gives them back on cancel.
    const empty = send(world, state, upgrade, T0);
    expect(empty.ok || empty.rejection.message).toBe(
      'Not enough Cobalt Ore for Jump Drive Upgrade.',
    );
    state = dev(state, { type: 'grant-dev-materials', material: 'cobalt-ore', amount: 50 });
    state = dev(state, { type: 'grant-dev-materials', material: 'nickel-ore', amount: 80 });
    state = must(world, state, upgrade, T0).state;
    expect(cargoOf(state, 'a')['cobalt-ore']).toBe(10);
    expect(cargoOf(state, 'a')['nickel-ore']).toBeUndefined();
    const again = send(world, state, upgrade, T0);
    expect(again.ok).toBe(false);
    const done = advance(world, state, T0 + 3 * MS_PER_DAY);
    expect(jumpDriveOf(done.state, 'a').stage).toBe(2);
    expect(jumpRange(done.state, 'a')).toBe(50);
    expect(done.events.find((e) => e.kind === 'task-completed')?.data).toMatchObject({
      kind: 'upgrade-jump-drive',
      readouts: { stage: 2, range: 50 },
    });
    const chart = localStarChart(done.state, 'a', VESSEL_LOCATION, JUMP_DRIVE_RANGE);
    expect(chart?.range).toBe(50);

    const next = send(world, done.state, upgrade, T0 + 3 * MS_PER_DAY);
    expect(next.ok || next.rejection.message).toBe(
      'Stage 3 needs milestone 10 (Interstellar Colony).',
    );
  }, 30_000);

  it('stops at stage 4 (1,000 ly)', () => {
    const state = withJumpDrive(departmentsGalaxy('drive-top', ['a']), 'a', {
      stage: 4,
      damaged: [],
    });
    expect(jumpRange(state, 'a')).toBe(1000);
    const top = send(world, state, upgrade, T0);
    expect(top.ok || top.rejection.message).toBe('The jump drive is at its last stage.');
    expect(jumpDriveView(state, 'a').next).toBeNull();
  }, 30_000);

  it('keeps its numbers consistent: ranges, milestones, levels and real materials', () => {
    expect(tuning.jumpDrive.stageRanges.value).toEqual([15, 50, 250, 1000]);
    // Generation guarantees somewhere to go within the stage-one range (0056 38i).
    expect(tuning.jumpDrive.stageRanges.value[0]).toBe(tuning.generation.stageOneRange.value);
    expect([2, 3, 4].map((s) => stageMilestone(s).number)).toEqual([5, 10, 15]);
    const upgrades = tuning.jumpDrive.upgrades.value;
    expect([upgrades['2'], upgrades['3'], upgrades['4']].map((u) => u.engineeringLevel)).toEqual([
      2, 3, 4,
    ]);
    for (const u of Object.values(upgrades)) {
      for (const id of Object.keys(u.materials)) expect(MATERIAL_IDS).toContain(id);
    }
    // Stage 4 takes the invented materials (0074).
    expect(Object.keys(upgrades['4'].materials).sort()).toEqual(['hadalite', 'zephyrium']);
    expect(JUMP_DRIVE_PARTS).toHaveLength(7);
  });
});

describe('the jump drive view part', () => {
  it('shows the stage, the damaged parts and what the next stage needs', () => {
    const state = departmentsGalaxy('drive-view', ['a']);
    const view = jumpDriveView(state, 'a');
    expect(view).toMatchObject({
      stage: 1,
      range: 15,
      repaired: false,
      damaged: [
        { id: 'containment-chamber', name: 'Containment Chamber' },
        { id: 'navigation-calibration', name: 'Navigation Calibration' },
      ],
      next: {
        stage: 2,
        range: 50,
        milestone: { number: 5, name: 'Small Colony' },
        engineeringLevel: 2,
        problem: 'Repair the jump drive first.',
      },
    });
    expect(view.next?.materials.length).toBeGreaterThan(0);
  }, 30_000);
});
