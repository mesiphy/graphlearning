import type {
  TextVault,
  VaultEntryKind,
} from "../../src/application/ports/text-vault";
import { normalizeVaultPath } from "../../src/services/path-sanitizer";

export interface FakeTextVaultSnapshot {
  readonly folders: readonly string[];
  readonly files: readonly (readonly [string, string])[];
}

export class FakeTextVault implements TextVault {
  readonly normalizePathCalls: string[] = [];
  readonly listFilesCalls: string[] = [];
  readonly listFoldersCalls: string[] = [];
  readonly createFolderCalls: string[] = [];
  readonly createTextFileCalls: string[] = [];
  readonly processTextFileCalls: string[] = [];

  private readonly folders: Set<string>;
  private readonly files: Map<string, string>;

  constructor(snapshot?: FakeTextVaultSnapshot) {
    this.folders = new Set(snapshot?.folders ?? [""]);
    this.folders.add("");
    this.files = new Map(snapshot?.files ?? []);
  }

  normalizePath(path: string): string {
    this.normalizePathCalls.push(path);
    return normalizeVaultPath(path);
  }

  getEntryKind(path: string): VaultEntryKind | null {
    const normalizedPath = normalizeVaultPath(path);
    if (this.files.has(normalizedPath)) return "file";
    if (this.folders.has(normalizedPath)) return "folder";
    return null;
  }

  async createFolder(path: string): Promise<void> {
    const normalizedPath = normalizeVaultPath(path);
    if (this.files.has(normalizedPath) || this.folders.has(normalizedPath)) {
      throw new Error("A Fake Vault entry already exists at this path.");
    }
    const parent = parentPath(normalizedPath);
    if (!this.folders.has(parent)) {
      throw new Error("The Fake Vault parent folder does not exist.");
    }
    this.folders.add(normalizedPath);
    this.createFolderCalls.push(normalizedPath);
  }

  async createTextFile(path: string, content: string): Promise<void> {
    const normalizedPath = normalizeVaultPath(path);
    if (this.files.has(normalizedPath) || this.folders.has(normalizedPath)) {
      throw new Error("A Fake Vault entry already exists at this path.");
    }
    if (!this.folders.has(parentPath(normalizedPath))) {
      throw new Error("The Fake Vault parent folder does not exist.");
    }
    this.files.set(normalizedPath, content);
    this.createTextFileCalls.push(normalizedPath);
  }

  async readTextFile(path: string): Promise<string> {
    const normalizedPath = normalizeVaultPath(path);
    const content = this.files.get(normalizedPath);
    if (content === undefined) {
      throw new Error("The requested Fake Vault file does not exist.");
    }
    return content;
  }

  async processTextFile(
    path: string,
    transform: (currentContent: string) => string,
  ): Promise<string> {
    const normalizedPath = normalizeVaultPath(path);
    const currentContent = this.files.get(normalizedPath);
    if (currentContent === undefined) {
      throw new Error("The requested Fake Vault file does not exist.");
    }
    this.processTextFileCalls.push(normalizedPath);
    const updatedContent = transform(currentContent);
    this.files.set(normalizedPath, updatedContent);
    return updatedContent;
  }

  listFiles(folderPath: string): readonly string[] {
    const normalizedPath = normalizeVaultPath(folderPath);
    if (!this.folders.has(normalizedPath)) {
      throw new Error("The requested Fake Vault folder does not exist.");
    }
    this.listFilesCalls.push(normalizedPath);
    return [...this.files.keys()]
      .filter((path) => parentPath(path) === normalizedPath)
      .sort(comparePaths);
  }

  listFolders(folderPath: string): readonly string[] {
    const normalizedPath = normalizeVaultPath(folderPath);
    if (!this.folders.has(normalizedPath)) {
      throw new Error("The requested Fake Vault folder does not exist.");
    }
    this.listFoldersCalls.push(normalizedPath);
    return [...this.folders]
      .filter(
        (path) => path !== normalizedPath && parentPath(path) === normalizedPath,
      )
      .sort(comparePaths);
  }

  snapshot(): FakeTextVaultSnapshot {
    return {
      folders: [...this.folders].sort(comparePaths),
      files: [...this.files.entries()].sort(([left], [right]) =>
        comparePaths(left, right),
      ),
    };
  }
}

function parentPath(path: string): string {
  const slashIndex = path.lastIndexOf("/");
  return slashIndex < 0 ? "" : path.slice(0, slashIndex);
}

function comparePaths(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}
