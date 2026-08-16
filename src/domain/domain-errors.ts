export type DomainErrorCode =
  | "invalid_generated_id"
  | "invalid_display_order"
  | "invalid_vault_path"
  | "path_conflict_limit";

export class DomainError extends Error {
  constructor(
    readonly code: DomainErrorCode,
    safeMessage: string,
  ) {
    super(safeMessage);
    this.name = "DomainError";
  }
}

export type MarkdownCodecErrorCode =
  | "missing_frontmatter"
  | "invalid_frontmatter"
  | "unsupported_schema_version"
  | "invalid_domain_data"
  | "damaged_boundaries"
  | "legacy_format_invalid"
  | "reserved_marker_in_content";

export class MarkdownCodecError extends Error {
  constructor(
    readonly code: MarkdownCodecErrorCode,
    safeMessage: string,
  ) {
    super(safeMessage);
    this.name = "MarkdownCodecError";
  }
}
