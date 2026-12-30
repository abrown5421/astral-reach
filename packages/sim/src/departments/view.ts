// The departments view part (AR-0101, AR-0102, AR-0106): every department in display order, with
// its crew, level, head (or candidates while a Deputy runs it), slots, running tasks and the task
// kinds it can start.

import { DepartmentsPartSchema, type HeadTraitView } from '../contract/departments.js';
import { viewPart, type ViewPart } from '../views/view.js';
import { departmentsOf, gameYearsBetween } from './access.js';
import { transfersOf } from './crew.js';
import {
  DEPARTMENT_IDS,
  DEPARTMENT_NAMES,
  MAX_DEPARTMENT_LEVEL,
  type HeadTraitId,
} from './schema.js';
import { HEAD_AXIS_TEXT, HEAD_TRAITS } from './traits.js';
import { departmentQuality, levelBlocker, raiseTime, type DepartmentLevelHooks } from './levels.js';
import { queueLength, queueOf, taskSlots, tasksOf, type TaskSystem } from './tasks.js';

/** A trait at a glance: its name, its benefit and its drawback. */
export function traitView(id: HeadTraitId): HeadTraitView {
  const { name, benefit, drawback } = HEAD_TRAITS[id];
  return {
    id,
    name,
    benefit: { axis: benefit, text: HEAD_AXIS_TEXT[benefit].benefit },
    drawback: { axis: drawback, text: HEAD_AXIS_TEXT[drawback].drawback },
  };
}

/** The departments view part for a task system. */
export function departmentsViewPart(
  system: TaskSystem,
  levels: DepartmentLevelHooks,
): ViewPart<typeof DepartmentsPartSchema> {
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
        levelCap: Math.max(
          1,
          Math.min(MAX_DEPARTMENT_LEVEL, levels.milestoneCap(state, commanderId, id)),
        ),
        nextLevel:
          department.level >= MAX_DEPARTMENT_LEVEL
            ? null
            : {
                level: department.level + 1,
                baseDuration: raiseTime(department.level + 1),
                inputs: [...levels.structure(state, commanderId, id, department.level + 1)],
                blocked: levelBlocker(state, commanderId, id, department.level + 1, levels) ?? null,
              },
        quality: departmentQuality(department),
        crew: department.crew,
        head:
          department.head === null
            ? null
            : {
                id: department.head.id,
                age: gameYearsBetween(department.head.bornAt, now),
                appointedAt: department.head.appointedAt,
                trait: traitView(department.head.trait),
              },
        candidates: department.candidates.map((c) => ({
          id: c.id,
          age: gameYearsBetween(c.bornAt, now),
          trait: traitView(c.trait),
        })),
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
