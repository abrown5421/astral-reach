// The departments view part (AR-0101, AR-0102): every department in display order, with its crew,
// level, head, slots, running tasks and the task kinds it can start.

import { DepartmentsPartSchema } from '../contract/departments.js';
import { viewPart, type ViewPart } from '../views/view.js';
import { departmentsOf, gameYearsBetween } from './access.js';
import { transfersOf } from './crew.js';
import { DEPARTMENT_IDS, DEPARTMENT_NAMES } from './schema.js';
import { queueLength, queueOf, taskSlots, tasksOf, type TaskSystem } from './tasks.js';

/** The departments view part for a task system. */
export function departmentsViewPart(system: TaskSystem): ViewPart<typeof DepartmentsPartSchema> {
  return viewPart(DepartmentsPartSchema, (state, commanderId, now) => {
    const own = departmentsOf(state, commanderId);
    if (own === undefined)
      return { departments: [], crewTotal: 0, transfers: [], crewInTransfer: 0 };
    const tasks = tasksOf(state, commanderId);
    const kinds = Object.values(system.kinds);
    const nameOf = (kind: string): string =>
      Object.hasOwn(system.kinds, kind) ? (system.kinds[kind]?.name ?? kind) : kind;
    const departments = DEPARTMENT_IDS.map((id) => {
      const department = own[id];
      return {
        id,
        name: DEPARTMENT_NAMES[id],
        unlocked: department.unlocked,
        level: department.level,
        crew: department.crew,
        head:
          department.head === null
            ? null
            : {
                id: department.head.id,
                age: gameYearsBetween(department.head.bornAt, now),
                appointedAt: department.head.appointedAt,
              },
        slots: taskSlots(department),
        running: tasks.running
          .filter((t) => t.lead === id || t.support === id)
          .map((t) => ({
            id: t.id,
            kind: t.kind,
            name: nameOf(t.kind),
            role: t.lead === id ? ('lead' as const) : ('support' as const),
            partner: t.lead === id ? t.support : t.lead,
            startedAt: t.startedAt,
            endsAt: t.endsAt,
            breakdown: t.breakdown,
          })),
        queue: queueOf(tasks, id).map((t) => ({
          id: t.id,
          kind: t.kind,
          name: nameOf(t.kind),
          partner: t.support,
          queuedAt: t.queuedAt,
        })),
        queueLength: queueLength(),
        taskKinds: kinds
          .filter((k) => k.lead === id)
          .map((k) => ({ id: k.id, name: k.name, support: k.support ?? null })),
      };
    });
    const transfers = transfersOf(state, commanderId);
    return {
      departments,
      crewTotal: departments.reduce((sum, d) => sum + d.crew, 0),
      transfers,
      crewInTransfer: transfers.reduce((sum, t) => sum + t.count, 0),
    };
  });
}
