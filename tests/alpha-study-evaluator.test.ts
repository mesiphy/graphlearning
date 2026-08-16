import {
  mkdtempSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

import { describe, expect, it } from "vitest";

interface ParticipantRecord {
  participantCode: string;
  firstUseObserved: true;
  usedRealLearningTask: boolean;
  configuredSecretReferenceIndependently: boolean;
  createdRootQuestion: boolean;
  createdAtLeastThreeBranches: boolean;
  understoodSendingScope: boolean;
  organizedSession: boolean;
  openedSummarySourceLink: boolean;
  generatedAndOpenedCanvas: boolean;
  completedEndToEndWithoutDeveloperControl: boolean;
  day7InterviewCompleted: boolean;
  day14InterviewCompleted: boolean;
  qualifyingSessionCount: number;
  organizedQualifyingSessionCount: number;
  organizedSessionsReopenedWithin7DaysCount: number;
  voluntaryAnonymousExportProvided: boolean;
}

interface StudyInput {
  schemaVersion: 1;
  observationWindowCompleted: boolean;
  sanitizedQualitativeSynthesisCompleted: boolean;
  participants: ParticipantRecord[];
  incidentCounts: {
    sev1: number;
    sev2: number;
    sev3: number;
    sev4: number;
  };
}

describe("A0 alpha study evaluator", () => {
  it("evaluates the frozen go gates without returning participant codes", () => {
    const input = passingStudy();
    const result = runEvaluator(input);

    expect(result.status).toBe(0);
    const report = JSON.parse(result.stdout) as {
      decisionReadiness: string;
      gateResult: string;
      metrics: Record<string, unknown>;
      thresholds: Record<string, { passed: boolean }>;
    };
    expect(report.decisionReadiness).toBe("ready");
    expect(report.gateResult).toBe("go_eligible");
    expect(report.metrics).toMatchObject({
      participantCount: 5,
      qualifyingSessionCount: 10,
      organizedQualifyingSessionCount: 6,
      organizationUsageRate: 0.6,
      organizedSessionsReopenedWithin7DaysCount: 3,
      summaryReopenRate: 0.5,
      independentCompletionCount: 4,
      voluntaryAnonymousExportCount: 5,
    });
    expect(
      Object.values(report.thresholds).every((gate) => gate.passed),
    ).toBe(true);
    expect(result.stdout).not.toContain('"participantCode"');
    expect(result.stdout).not.toContain("P01");
  });

  it("does not declare a result before the observation evidence is complete", () => {
    const input = passingStudy();
    input.observationWindowCompleted = false;
    input.participants[0]!.day14InterviewCompleted = false;

    const result = runEvaluator(input);
    const report = JSON.parse(result.stdout) as {
      decisionReadiness: string;
      gateResult: string;
      dataCompleteness: { complete: boolean };
    };

    expect(result.status).toBe(0);
    expect(report.decisionReadiness).toBe("not_ready");
    expect(report.gateResult).toBe("not_ready");
    expect(report.dataCompleteness.complete).toBe(false);
  });

  it("reports failed frozen thresholds without choosing iterate or stop", () => {
    const input = passingStudy();
    input.incidentCounts.sev1 = 1;

    const result = runEvaluator(input);
    const report = JSON.parse(result.stdout) as {
      gateResult: string;
      thresholds: { noSev1Incidents: { passed: boolean } };
    };

    expect(result.status).toBe(0);
    expect(report.gateResult).toBe("thresholds_not_met");
    expect(report.thresholds.noSev1Incidents.passed).toBe(false);
    expect(result.stdout).not.toContain('"decision"');
    expect(result.stdout).not.toContain('"iterate"');
    expect(result.stdout).not.toContain('"stop"');
  });

  it("rejects extra fields and impossible counters without printing input", () => {
    const input = passingStudy() as StudyInput & {
      unexpectedField?: string;
    };
    input.unexpectedField = "synthetic-private-value";
    input.participants[0]!.organizedSessionsReopenedWithin7DaysCount = 3;
    input.participants[0]!.organizedQualifyingSessionCount = 2;

    const result = runEvaluator(input);

    expect(result.status).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toBe(
      "Alpha study input validation failed; no input values were printed.\n",
    );
    expect(result.stderr).not.toContain("synthetic-private-value");
    expect(result.stderr).not.toContain("P01");
  });
});

function passingStudy(): StudyInput {
  const participants = Array.from({ length: 5 }, (_, index) =>
    participant(`P0${index + 1}`, index),
  );
  return {
    schemaVersion: 1,
    observationWindowCompleted: true,
    sanitizedQualitativeSynthesisCompleted: true,
    participants,
    incidentCounts: {
      sev1: 0,
      sev2: 0,
      sev3: 1,
      sev4: 2,
    },
  };
}

function participant(code: string, index: number): ParticipantRecord {
  return {
    participantCode: code,
    firstUseObserved: true,
    usedRealLearningTask: true,
    configuredSecretReferenceIndependently: true,
    createdRootQuestion: true,
    createdAtLeastThreeBranches: true,
    understoodSendingScope: true,
    organizedSession: true,
    openedSummarySourceLink: true,
    generatedAndOpenedCanvas: true,
    completedEndToEndWithoutDeveloperControl: index < 4,
    day7InterviewCompleted: true,
    day14InterviewCompleted: true,
    qualifyingSessionCount: 2,
    organizedQualifyingSessionCount: index === 0 ? 2 : 1,
    organizedSessionsReopenedWithin7DaysCount: index < 3 ? 1 : 0,
    voluntaryAnonymousExportProvided: true,
  };
}

function runEvaluator(input: unknown): {
  readonly status: number | null;
  readonly stdout: string;
  readonly stderr: string;
} {
  const temporaryFolder = mkdtempSync(join(tmpdir(), "learnbranch-a0-"));
  const inputPath = join(temporaryFolder, "study-input.json");
  writeFileSync(inputPath, `${JSON.stringify(input)}\n`, "utf8");
  try {
    const result = spawnSync(
      process.execPath,
      ["scripts/aggregate-alpha-evaluation.mjs", inputPath],
      {
        cwd: process.cwd(),
        encoding: "utf8",
      },
    );
    return {
      status: result.status,
      stdout: result.stdout,
      stderr: result.stderr,
    };
  } finally {
    unlinkSync(inputPath);
    rmdirSync(temporaryFolder);
  }
}
