import type { DeepSeekModel } from "../ports/deepseek-client";
import {
  type OrganizerInputResult,
  OrganizerInputBuilder,
} from "../services/organizer-input-builder";
import {
  LearningOrganizerService,
  type OrganizerOutputIssueCode,
} from "../services/learning-organizer-service";
import { loadLearningSessionTree } from "../services/load-learning-session-tree";
import { SessionMutex } from "../services/session-mutex";
import { renderLearningSummary } from "../services/summary-markdown-renderer";
import type { LearningMapDraft } from "../../domain/learning-map-draft";
import type { StoredLearningSession } from "../../repositories/session-repository";
import { NodeRepository } from "../../repositories/node-repository";
import { OrganizerOutputRepository } from "../../repositories/organizer-output-repository";
import { SessionRepository } from "../../repositories/session-repository";

export interface OrganizeLearningSessionInput {
  readonly folderPath: string;
}

export interface OrganizeLearningSessionPreview {
  readonly model: DeepSeekModel;
  readonly nodeCount: number;
  readonly estimatedChars: number;
  readonly truncatedNodeIds: readonly string[];
}

interface OrganizeBaseResult {
  readonly model: string;
  readonly attemptCount: number;
  readonly nodeCount: number;
}

export interface OrganizedLearningSessionResult extends OrganizeBaseResult {
  readonly outcome: "ready";
  readonly summaryPath: string;
  readonly draft: LearningMapDraft;
  readonly storedSession: StoredLearningSession;
}

export interface InvalidLearningOrganizationResult extends OrganizeBaseResult {
  readonly outcome: "invalid";
  readonly failurePath: string;
  readonly issueCodes: readonly OrganizerOutputIssueCode[];
}

export type OrganizeLearningSessionResult =
  | OrganizedLearningSessionResult
  | InvalidLearningOrganizationResult;

export class OrganizeLearningSessionUseCase {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly nodeRepository: NodeRepository,
    private readonly outputRepository: OrganizerOutputRepository,
    private readonly inputBuilder: OrganizerInputBuilder,
    private readonly organizerService: LearningOrganizerService,
    private readonly sessionMutex: SessionMutex,
    private readonly getOrganizerModel: () => DeepSeekModel,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  async preview(
    input: OrganizeLearningSessionInput,
  ): Promise<OrganizeLearningSessionPreview> {
    const loaded = await loadLearningSessionTree(
      this.sessionRepository,
      this.nodeRepository,
      input.folderPath,
    );
    const organizerInput = this.inputBuilder.build(
      loaded.tree.session,
      loaded.tree.preorder,
    );
    return toPreview(organizerInput, this.getOrganizerModel());
  }

  async execute(
    input: OrganizeLearningSessionInput,
  ): Promise<OrganizeLearningSessionResult> {
    const stored = await this.sessionRepository.load(input.folderPath);
    return this.sessionMutex.runExclusive(stored.session.id, async () => {
      const loaded = await loadLearningSessionTree(
        this.sessionRepository,
        this.nodeRepository,
        input.folderPath,
      );
      const organizerInput = this.inputBuilder.build(
        loaded.tree.session,
        loaded.tree.preorder,
      );
      const model = this.getOrganizerModel();
      const organized = await this.organizerService.organize(
        organizerInput.json,
        new Set(loaded.tree.nodesById.keys()),
        model,
      );
      const generatedAt = this.now();

      if (organized.outcome === "invalid") {
        const failure = await this.outputRepository.createFailure(
          loaded.location,
          generatedAt,
          renderFailureReport(generatedAt, model, organized.attempts),
        );
        return {
          outcome: "invalid",
          failurePath: failure.filePath,
          issueCodes: [
            ...new Set(
              organized.attempts.flatMap((attempt) => attempt.issueCodes),
            ),
          ],
          model,
          attemptCount: organized.attempts.length,
          nodeCount: organizerInput.nodeCount,
        };
      }

      const markdown = renderLearningSummary({
        session: loaded.tree.session,
        draft: organized.draft,
        nodeFiles: loaded.nodeFiles,
        generatedAt,
        model: organized.response.model,
      });
      const summary = await this.outputRepository.createSummary(
        loaded.location,
        generatedAt,
        markdown,
      );
      const storedSession = await this.sessionRepository.update(
        input.folderPath,
        (session) => ({
          ...session,
          status: "organized",
          latestSummaryPath: summary.filePath,
          updatedAt: generatedAt,
        }),
      );
      return {
        outcome: "ready",
        summaryPath: summary.filePath,
        draft: organized.draft,
        storedSession,
        model: organized.response.model,
        attemptCount: organized.attemptCount,
        nodeCount: organizerInput.nodeCount,
      };
    });
  }
}

function toPreview(
  input: OrganizerInputResult,
  model: DeepSeekModel,
): OrganizeLearningSessionPreview {
  return {
    model,
    nodeCount: input.nodeCount,
    estimatedChars: input.estimatedChars,
    truncatedNodeIds: input.truncatedNodeIds,
  };
}

function renderFailureReport(
  generatedAt: string,
  model: DeepSeekModel,
  attempts: readonly {
    readonly attempt: number;
    readonly issueCodes: readonly OrganizerOutputIssueCode[];
    readonly rawContent?: string;
  }[],
): string {
  const lines = [
    "LearnBranch organizer validation failure",
    `generated_at: ${generatedAt}`,
    `model: ${model}`,
    `attempts: ${attempts.length}`,
    "",
  ];
  for (const attempt of attempts) {
    lines.push(
      `--- attempt ${attempt.attempt} ---`,
      `issues: ${attempt.issueCodes.join(", ")}`,
      attempt.rawContent ?? "[no response content]",
      "",
    );
  }
  return `${lines.join("\n").replace(/\r\n?/gu, "\n")}\n`;
}
