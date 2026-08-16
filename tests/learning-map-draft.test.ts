import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  LearningMapValidationError,
  parseLearningMapDraft,
  type LearningMapDraft,
  type LearningMapValidationIssueCode,
} from "../src/domain/learning-map-draft";

const A_ID = "22222222-2222-4222-8222-222222222222";
const B_ID = "44444444-4444-4444-8444-444444444444";
const C_ID = "66666666-6666-4666-8666-666666666666";
const UNKNOWN_ID = "88888888-8888-4888-8888-888888888888";
const ALLOWED_IDS = new Set([A_ID, B_ID, C_ID]);

const validFixture = JSON.parse(
  readFileSync(
    new URL("./fixtures/organizer/learning-map.valid.json", import.meta.url),
    "utf8",
  ),
) as unknown;

describe("LearningMapDraft", () => {
  it("parses a valid organizer fixture", () => {
    const result = parseLearningMapDraft(validFixture, ALLOWED_IDS);

    expect(result.title).toBe("Transformer 学习总结");
    expect(result.learningPath.map((step) => step.order)).toEqual([1, 2]);
    expect(result.keyInsights[0]?.sourceNodeIds).toEqual([B_ID]);
  });

  it("rejects empty sources, duplicate orders and invalid dependencies", () => {
    const candidate = structuredClone(validFixture) as LearningMapDraft;
    candidate.keyInsights[0]!.sourceNodeIds = [];
    candidate.learningPath[1]!.order = 1;
    candidate.learningPath[0]!.prerequisiteNodeIds = [B_ID];

    expectIssueCodes(candidate, [
      "empty_source",
      "duplicate_order",
      "non_sequential_order",
      "invalid_dependency",
    ]);
  });

  it("rejects a repeated learning-path node", () => {
    const candidate = structuredClone(validFixture) as LearningMapDraft;
    candidate.learningPath[1]!.nodeId = A_ID;

    expectIssueCodes(candidate, ["duplicate_learning_path_node"]);
  });

  it("property: every reference position rejects an unknown node ID", () => {
    const mutators: Array<(draft: LearningMapDraft) => void> = [
      (draft) => {
        draft.learningPath[0]!.nodeId = UNKNOWN_ID;
      },
      (draft) => {
        draft.learningPath[1]!.prerequisiteNodeIds = [UNKNOWN_ID];
      },
      (draft) => {
        draft.keyInsights[0]!.sourceNodeIds = [UNKNOWN_ID];
      },
      (draft) => {
        draft.unresolvedQuestions[0]!.sourceNodeIds = [UNKNOWN_ID];
      },
      (draft) => {
        draft.sideBranches[0]!.sourceNodeIds = [UNKNOWN_ID];
      },
      (draft) => {
        draft.suggestedNextStep.basedOnNodeIds = [UNKNOWN_ID];
      },
    ];

    for (const mutate of mutators) {
      const candidate = structuredClone(validFixture) as LearningMapDraft;
      mutate(candidate);
      expectIssueCodes(candidate, ["unknown_node_id"]);
    }
  });

  it("rejects malformed JSON-shaped data before semantic validation", () => {
    expectIssueCodes({ title: "Only a title" }, ["invalid_shape"]);
  });
});

function expectIssueCodes(
  candidate: unknown,
  expectedCodes: readonly LearningMapValidationIssueCode[],
): void {
  try {
    parseLearningMapDraft(candidate, ALLOWED_IDS);
  } catch (error) {
    expect(error).toBeInstanceOf(LearningMapValidationError);
    if (error instanceof LearningMapValidationError) {
      const codes = new Set(error.issues.map((issue) => issue.code));
      for (const code of expectedCodes) expect(codes.has(code)).toBe(true);
      return;
    }
  }
  throw new Error("Expected LearningMapDraft validation to fail.");
}
