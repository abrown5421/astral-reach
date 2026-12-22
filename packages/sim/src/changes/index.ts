export {
  ChangeIndexSchema,
  ChangeSchema,
  entityPath,
  EntityPathSchema,
  type Change,
  type ChangeIndex,
  type EntityPath,
} from './schema.js';
export {
  applyChanges,
  changeKind,
  changesFor,
  defineChangeKinds,
  recordChange,
  viewEntity,
  type ChangeError,
  type ChangeKind,
  type ChangeKinds,
  type ChangeResult,
} from './overlay.js';
