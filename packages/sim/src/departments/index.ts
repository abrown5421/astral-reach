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
export {
  CommanderTasksSchema,
  DurationBreakdownSchema,
  QueuedTaskSchema,
  RunningTaskSchema,
  TaskIdSchema,
  TaskInputSchema,
  type CommanderTasks,
  type DurationBreakdown,
  type QueuedTask,
  type RunningTask,
  type TaskInput,
} from './tasks-schema.js';
export { DEPARTMENTS_PART_ID, startingCrew, startingDepartments } from './starting.js';
export { departmentsOf, gameYearsBetween } from './access.js';
export { DEPARTMENTS_PART } from './part.js';
export { departmentsViewPart } from './view.js';
export { taskDuration } from './duration.js';
export {
  cancelTask,
  checkTaskOrder,
  defineTaskSystem,
  departmentsInvolved,
  NO_TASKS,
  queueLength,
  queueOf,
  slotsInUse,
  startOrQueueTask,
  startQueuedTasks,
  startTask,
  TASK_TIMER,
  taskCommands,
  taskKind,
  taskSlots,
  taskStartedEvent,
  tasksOf,
  taskTimerKinds,
  withTasks,
  type TaskContext,
  type TaskInputKind,
  type TaskKind,
  type TaskOrder,
  type TaskOutcome,
  type TaskSystem,
} from './tasks.js';
