export type RepositoryErrorCode =
  | "file_not_found"
  | "folder_not_found"
  | "path_type_conflict"
  | "session_mismatch"
  | "immutable_identity_changed";

export class RepositoryError extends Error {
  constructor(
    readonly code: RepositoryErrorCode,
    safeMessage: string,
    readonly path?: string,
  ) {
    super(safeMessage);
    this.name = "RepositoryError";
  }
}
