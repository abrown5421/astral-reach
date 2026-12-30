export {
  CommanderDepartmentsSchema,
  DEPARTMENT_IDS,
  DEPARTMENT_NAMES,
  DepartmentHeadSchema,
  DepartmentIdSchema,
  DepartmentSchema,
  MAX_DEPARTMENT_LEVEL,
  STARTING_DEPARTMENT_IDS,
  type CommanderDepartments,
  type Department,
  type DepartmentHead,
  type DepartmentId,
} from './schema.js';
export { DEPARTMENTS_PART_ID, startingCrew, startingDepartments } from './starting.js';
export {
  DEPARTMENTS_PART,
  DEPARTMENTS_VIEW_PART,
  departmentsOf,
  gameYearsBetween,
} from './part.js';
