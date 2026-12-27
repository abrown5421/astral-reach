export {
  GeneratorVersionSchema,
  SchemaVersionSchema,
  StoredDocumentBaseSchema,
  TemplateVersionSchema,
  versionedSchema,
  type GeneratorVersion,
  type TemplateVersion,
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
