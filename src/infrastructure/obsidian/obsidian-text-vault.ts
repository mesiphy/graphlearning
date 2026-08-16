import { normalizePath, TFile, TFolder, type Vault } from "obsidian";

import type {
  TextVault,
  VaultEntryKind,
} from "../../application/ports/text-vault";

export class ObsidianTextVault implements TextVault {
  constructor(private readonly vault: Vault) {}

  normalizePath(path: string): string {
    return normalizePath(path);
  }

  getEntryKind(path: string): VaultEntryKind | null {
    const entry = this.vault.getAbstractFileByPath(normalizePath(path));
    if (entry instanceof TFile) return "file";
    if (entry instanceof TFolder) return "folder";
    return null;
  }

  async createFolder(path: string): Promise<void> {
    await this.vault.createFolder(normalizePath(path));
  }

  async createTextFile(path: string, content: string): Promise<void> {
    await this.vault.create(normalizePath(path), content);
  }

  async readTextFile(path: string): Promise<string> {
    return this.vault.read(this.requireFile(path));
  }

  async processTextFile(
    path: string,
    transform: (currentContent: string) => string,
  ): Promise<string> {
    return this.vault.process(this.requireFile(path), transform);
  }

  listFiles(folderPath: string): readonly string[] {
    const normalizedPath = normalizePath(folderPath);
    const folder = this.vault.getFolderByPath(normalizedPath);
    if (folder === null) {
      throw new Error("The requested Vault folder does not exist.");
    }
    return folder.children
      .filter((entry): entry is TFile => entry instanceof TFile)
      .map((file) => file.path);
  }

  listFolders(folderPath: string): readonly string[] {
    const normalizedPath = normalizePath(folderPath);
    const folder = this.vault.getFolderByPath(normalizedPath);
    if (folder === null) {
      throw new Error("The requested Vault folder does not exist.");
    }
    return folder.children
      .filter((entry): entry is TFolder => entry instanceof TFolder)
      .map((child) => child.path);
  }

  private requireFile(path: string): TFile {
    const file = this.vault.getFileByPath(normalizePath(path));
    if (file === null) {
      throw new Error("The requested Vault file does not exist.");
    }
    return file;
  }
}
