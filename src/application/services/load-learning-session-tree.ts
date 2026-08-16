import {
  rebuildLearningTree,
  type RebuiltLearningTree,
} from "../../domain/learning-tree";
import type {
  NodeRepository,
  StoredLearningNode,
} from "../../repositories/node-repository";
import type {
  LearningSessionLocation,
  SessionRepository,
} from "../../repositories/session-repository";

export interface LoadedLearningSessionTree {
  readonly location: LearningSessionLocation;
  readonly tree: RebuiltLearningTree;
  readonly nodeFiles: readonly StoredLearningNode[];
}

export async function loadLearningSessionTree(
  sessionRepository: SessionRepository,
  nodeRepository: NodeRepository,
  folderPath: string,
): Promise<LoadedLearningSessionTree> {
  const storedSession = await sessionRepository.load(folderPath);
  const nodeFiles = await nodeRepository.loadAll(
    storedSession.location,
    storedSession.session.id,
  );
  const tree = rebuildLearningTree(
    storedSession.session,
    nodeFiles.map((record) => record.node),
  );
  return { location: storedSession.location, tree, nodeFiles };
}
