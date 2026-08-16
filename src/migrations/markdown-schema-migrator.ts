import { MarkdownCodecError } from "../domain/domain-errors";
import { DOMAIN_SCHEMA_VERSION } from "../domain/domain-primitives";
import { parseMarkdownDocument } from "../codecs/frontmatter-codec";

export type MarkdownDocumentKind = "session" | "node";

export interface MarkdownSchemaMigration {
  readonly kind: MarkdownDocumentKind;
  readonly fromVersion: number;
  readonly toVersion: number;
  migrate(markdown: string): string;
}

export interface MarkdownMigrationResult {
  readonly markdown: string;
  readonly kind: MarkdownDocumentKind;
  readonly fromVersion: number;
  readonly toVersion: number;
  readonly appliedVersions: readonly number[];
}

export type MarkdownMigrationErrorCode =
  | "future_schema_version"
  | "migration_required"
  | "invalid_migration";

export class MarkdownMigrationError extends Error {
  constructor(
    readonly code: MarkdownMigrationErrorCode,
    safeMessage: string,
  ) {
    super(safeMessage);
    this.name = "MarkdownMigrationError";
  }
}

export class MarkdownSchemaMigrator {
  private readonly migrations: ReadonlyMap<string, MarkdownSchemaMigration>;

  constructor(migrations: readonly MarkdownSchemaMigration[] = []) {
    const indexed = new Map<string, MarkdownSchemaMigration>();
    for (const migration of migrations) {
      if (
        !Number.isInteger(migration.fromVersion) ||
        migration.fromVersion < 0 ||
        migration.toVersion !== migration.fromVersion + 1 ||
        migration.toVersion > DOMAIN_SCHEMA_VERSION
      ) {
        throw new MarkdownMigrationError(
          "invalid_migration",
          "Schema migrations must advance exactly one supported version.",
        );
      }

      const key = migrationKey(migration.kind, migration.fromVersion);
      if (indexed.has(key)) {
        throw new MarkdownMigrationError(
          "invalid_migration",
          "A schema migration is registered more than once.",
        );
      }
      indexed.set(key, migration);
    }
    this.migrations = indexed;
  }

  migrate(markdown: string, kind: MarkdownDocumentKind): MarkdownMigrationResult {
    const fromVersion = readSchemaVersion(markdown);
    if (fromVersion > DOMAIN_SCHEMA_VERSION) {
      throw new MarkdownMigrationError(
        "future_schema_version",
        "This Markdown document uses a newer unsupported schema version.",
      );
    }

    let currentMarkdown = markdown;
    let currentVersion = fromVersion;
    const appliedVersions: number[] = [];

    while (currentVersion < DOMAIN_SCHEMA_VERSION) {
      const migration = this.migrations.get(migrationKey(kind, currentVersion));
      if (migration === undefined) {
        throw new MarkdownMigrationError(
          "migration_required",
          "This Markdown document requires an explicit schema migration.",
        );
      }

      const migrated = migration.migrate(currentMarkdown);
      const migratedVersion = readSchemaVersion(migrated);
      if (migratedVersion !== migration.toVersion) {
        throw new MarkdownMigrationError(
          "invalid_migration",
          "A schema migration produced an unexpected schema version.",
        );
      }

      appliedVersions.push(currentVersion);
      currentMarkdown = migrated;
      currentVersion = migratedVersion;
    }

    return {
      markdown: currentMarkdown,
      kind,
      fromVersion,
      toVersion: currentVersion,
      appliedVersions,
    };
  }
}

function readSchemaVersion(markdown: string): number {
  const version = parseMarkdownDocument(markdown).frontmatter.schema_version;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 0) {
    throw new MarkdownCodecError(
      "invalid_frontmatter",
      "Markdown schema_version must be a non-negative integer.",
    );
  }
  return version;
}

function migrationKey(kind: MarkdownDocumentKind, version: number): string {
  return `${kind}:${version}`;
}
