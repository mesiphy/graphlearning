export type VaultEntryKind = "file" | "folder";

/**
 * Minimal path-based Vault surface used by persistence code.
 * Implementations must list only direct children of the requested folder.
 */
export interface TextVault {
  normalizePath(path: string): string;
  getEntryKind(path: string): VaultEntryKind | null;
  createFolder(path: string): Promise<void>;
  createTextFile(path: string, content: string): Promise<void>;
  readTextFile(path: string): Promise<string>;
  processTextFile(
    path: string,
    transform: (currentContent: string) => string,
  ): Promise<string>;
  listFiles(folderPath: string): readonly string[];
  listFolders(folderPath: string): readonly string[];
}
