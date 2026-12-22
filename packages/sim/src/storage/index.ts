export {
  GeneratorVersionSchema,
  SchemaVersionSchema,
  StoredDocumentBaseSchema,
  versionedSchema,
  type GeneratorVersion,
  type StoredDocumentBase,
} from './document.js';
export {
  checkMigrationChain,
  defineDocumentType,
  migrate,
  migration,
  type DocumentType,
  type Migration,
  type MigrationError,
  type MigrationErrorCode,
  type MigrationResult,
} from './migrate.js';
export { DOCUMENT_TYPES } from './registry.js';
