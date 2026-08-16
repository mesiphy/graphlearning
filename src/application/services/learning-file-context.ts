import { ApplicationError } from "../application-errors";
import { loadLearningSessionTree } from "./load-learning-session-tree";
import type { LoadedLearningSessionTree } from "./load-learning-session-tree";
import type { StoredLearningNode } from "../../repositories/node-repository";
import { NodeRepository } from "../../repositories/node-repository";
import { SessionRepository } from "../../repositories/session-repository";
import { normalizeVaultPath } from "../../services/path-sanitizer";

export interface LearningFileContext {
  readonly folderPath: string;
  readonly currentNode?: StoredLearningNode;
  readonly loaded: LoadedLearningSessionTree;
}

export class LearningFileContextService {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly nodeRepository: NodeRepository,
    private readonly beforeLoad?: (folderPath: string) => Promise<void>,
  ) {}

  async resolve(filePath: string): Promise<LearningFileContext> {
    const resolved = resolveLearningFilePath(filePath);
    if (resolved === null) {
      throw new ApplicationError(
        "not_learning_node",
        "The active file is not inside a learning session.",
      );
    }
    await this.beforeLoad?.(resolved.folderPath);
    const loaded = await loadLearningSessionTree(
      this.sessionRepository,
      this.nodeRepository,
      resolved.folderPath,
    );
    const currentNode =
      resolved.kind === "node"
        ? loaded.nodeFiles.find((record) => record.filePath === resolved.filePath)
        : undefined;
    if (resolved.kind === "node" && currentNode === undefined) {
      throw new ApplicationError(
        "node_not_found",
        "The active learning node could not be loaded.",
      );
    }
    return { folderPath: resolved.folderPath, currentNode, loaded };
  }
}

export type ResolvedLearningFilePath =
  | {
      readonly kind: "session";
      readonly folderPath: string;
      readonly filePath: string;
    }
  | {
      readonly kind: "node";
      readonly folderPath: string;
      readonly filePath: string;
    };

export function resolveLearningFilePath(
  inputPath: string,
): ResolvedLearningFilePath | null {
  let filePath: string;
  try {
    filePath = normalizeVaultPath(inputPath);
  } catch {
    return null;
  }

  if (filePath.endsWith("/session.md")) {
    return {
      kind: "session",
      folderPath: filePath.slice(0, -"/session.md".length),
      filePath,
    };
  }

  const marker = "/nodes/";
  const markerIndex = filePath.lastIndexOf(marker);
  if (markerIndex <= 0) return null;
  const fileName = filePath.slice(markerIndex + marker.length);
  if (fileName.includes("/") || !fileName.toLocaleLowerCase("en-US").endsWith(".md")) {
    return null;
  }
  return {
    kind: "node",
    folderPath: filePath.slice(0, markerIndex),
    filePath,
  };
}
