// Dev task kinds (AR-0102): stand-in department tasks for local and test builds, so the departments
// panel, scenarios and browser walks have something to run before real task kinds arrive with their
// epics. Not game design; never registered in staging or production.
//
// - `dev-drill-<department>`: a drill in one department (every department, so a locked one shows
//   its refusal), taking `gameDays` of base time (5 by default: about 20 real minutes).
// - `dev-joint-sweep`: a joint drill led by Science with Tactical supporting.

import { z } from 'zod';
import { departmentsOf } from '../departments/access.js';
import { DEPARTMENT_IDS, DEPARTMENT_NAMES, type DepartmentId } from '../departments/schema.js';
import { taskKind, type TaskKind } from '../departments/tasks.js';
import { gameDays } from '../time/index.js';

const DrillParamsSchema = z.strictObject({
  gameDays: z.number().int().min(1).max(60).default(5),
});

function drill(id: string, name: string, lead: DepartmentId, support?: DepartmentId): TaskKind {
  return taskKind({
    id,
    name,
    lead,
    ...(support === undefined ? {} : { support }),
    params: DrillParamsSchema,
    baseDuration: (params) => gameDays(params.gameDays),
    complete: (state, commanderId, task) => ({
      state,
      readouts: {
        department: DEPARTMENT_NAMES[lead],
        crew: departmentsOf(state, commanderId)?.[lead].crew ?? 0,
        gameDays: task.params.gameDays,
      },
    }),
  });
}

/** The dev task kinds: a drill per department and one joint drill. */
export const DEV_TASK_KINDS: readonly TaskKind[] = [
  ...DEPARTMENT_IDS.map((id) => drill(`dev-drill-${id}`, `Drill (dev)`, id)),
  drill('dev-joint-sweep', 'Joint sweep (dev)', 'science', 'tactical'),
];
