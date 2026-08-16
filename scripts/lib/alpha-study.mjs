import { z } from "zod";

export const ALPHA_STUDY_SCHEMA_VERSION = 1;

export const ALPHA_GO_THRESHOLDS = Object.freeze({
  participantCount: 5,
  qualifyingSessionCount: 10,
  organizationUsageRate: 0.6,
  summaryReopenRate: 0.4,
  independentCompletionCount: 4,
  sev1Count: 0,
});

const ParticipantRecordSchema = z
  .object({
    participantCode: z.string().regex(/^P(?:0[1-9]|[1-9][0-9])$/u),
    firstUseObserved: z.literal(true),
    usedRealLearningTask: z.boolean(),
    configuredSecretReferenceIndependently: z.boolean(),
    createdRootQuestion: z.boolean(),
    createdAtLeastThreeBranches: z.boolean(),
    understoodSendingScope: z.boolean(),
    organizedSession: z.boolean(),
    openedSummarySourceLink: z.boolean(),
    generatedAndOpenedCanvas: z.boolean(),
    completedEndToEndWithoutDeveloperControl: z.boolean(),
    day7InterviewCompleted: z.boolean(),
    day14InterviewCompleted: z.boolean(),
    qualifyingSessionCount: z.number().int().nonnegative(),
    organizedQualifyingSessionCount: z.number().int().nonnegative(),
    organizedSessionsReopenedWithin7DaysCount: z
      .number()
      .int()
      .nonnegative(),
    voluntaryAnonymousExportProvided: z.boolean(),
  })
  .strict()
  .superRefine((record, context) => {
    if (
      record.organizedQualifyingSessionCount > record.qualifyingSessionCount
    ) {
      context.addIssue({
        code: "custom",
        path: ["organizedQualifyingSessionCount"],
        message:
          "Organized qualifying sessions cannot exceed qualifying sessions.",
      });
    }
    if (
      record.organizedSessionsReopenedWithin7DaysCount >
      record.organizedQualifyingSessionCount
    ) {
      context.addIssue({
        code: "custom",
        path: ["organizedSessionsReopenedWithin7DaysCount"],
        message:
          "Reopened sessions cannot exceed organized qualifying sessions.",
      });
    }
    if (!record.usedRealLearningTask && record.qualifyingSessionCount > 0) {
      context.addIssue({
        code: "custom",
        path: ["qualifyingSessionCount"],
        message:
          "A participant without a real learning task cannot have qualifying sessions.",
      });
    }
    if (
      record.organizedQualifyingSessionCount > 0 &&
      !record.organizedSession
    ) {
      context.addIssue({
        code: "custom",
        path: ["organizedSession"],
        message:
          "An organized qualifying session requires an observed organization action.",
      });
    }
    if (
      record.completedEndToEndWithoutDeveloperControl &&
      !completedAllFirstUseSteps(record)
    ) {
      context.addIssue({
        code: "custom",
        path: ["completedEndToEndWithoutDeveloperControl"],
        message:
          "Independent end-to-end completion requires every first-use step.",
      });
    }
  });

export const AlphaStudyInputSchema = z
  .object({
    schemaVersion: z.literal(ALPHA_STUDY_SCHEMA_VERSION),
    observationWindowCompleted: z.boolean(),
    sanitizedQualitativeSynthesisCompleted: z.boolean(),
    participants: z.array(ParticipantRecordSchema).max(50),
    incidentCounts: z
      .object({
        sev1: z.number().int().nonnegative(),
        sev2: z.number().int().nonnegative(),
        sev3: z.number().int().nonnegative(),
        sev4: z.number().int().nonnegative(),
      })
      .strict(),
  })
  .strict()
  .superRefine((study, context) => {
    const seenCodes = new Set();
    for (const [index, participant] of study.participants.entries()) {
      if (seenCodes.has(participant.participantCode)) {
        context.addIssue({
          code: "custom",
          path: ["participants", index, "participantCode"],
          message: "Participant codes must be unique.",
        });
      }
      seenCodes.add(participant.participantCode);
    }
  });

export function evaluateAlphaStudy(input) {
  const study = AlphaStudyInputSchema.parse(input);
  const participantCount = study.participants.length;
  const qualifyingSessionCount = sumBy(
    study.participants,
    (participant) => participant.qualifyingSessionCount,
  );
  const organizedQualifyingSessionCount = sumBy(
    study.participants,
    (participant) => participant.organizedQualifyingSessionCount,
  );
  const organizedSessionsReopenedWithin7DaysCount = sumBy(
    study.participants,
    (participant) =>
      participant.organizedSessionsReopenedWithin7DaysCount,
  );
  const independentCompletionCount = study.participants.filter(
    (participant) =>
      participant.completedEndToEndWithoutDeveloperControl,
  ).length;
  const voluntaryAnonymousExportCount = study.participants.filter(
    (participant) => participant.voluntaryAnonymousExportProvided,
  ).length;
  const day7InterviewCount = study.participants.filter(
    (participant) => participant.day7InterviewCompleted,
  ).length;
  const day14InterviewCount = study.participants.filter(
    (participant) => participant.day14InterviewCompleted,
  ).length;
  const organizationUsageRate = divideOrNull(
    organizedQualifyingSessionCount,
    qualifyingSessionCount,
  );
  const summaryReopenRate = divideOrNull(
    organizedSessionsReopenedWithin7DaysCount,
    organizedQualifyingSessionCount,
  );

  const dataCompleteness = {
    observationWindowCompleted: study.observationWindowCompleted,
    sanitizedQualitativeSynthesisCompleted:
      study.sanitizedQualitativeSynthesisCompleted,
    allDay7InterviewsCompleted:
      participantCount > 0 && day7InterviewCount === participantCount,
    allDay14InterviewsCompleted:
      participantCount > 0 && day14InterviewCount === participantCount,
  };
  const complete = Object.values(dataCompleteness).every(Boolean);

  const thresholds = {
    minimumParticipants: threshold(
      ALPHA_GO_THRESHOLDS.participantCount,
      participantCount,
      participantCount >= ALPHA_GO_THRESHOLDS.participantCount,
    ),
    minimumQualifyingSessions: threshold(
      ALPHA_GO_THRESHOLDS.qualifyingSessionCount,
      qualifyingSessionCount,
      qualifyingSessionCount >= ALPHA_GO_THRESHOLDS.qualifyingSessionCount,
    ),
    minimumOrganizationUsageRate: threshold(
      ALPHA_GO_THRESHOLDS.organizationUsageRate,
      organizationUsageRate,
      organizationUsageRate !== null &&
        organizationUsageRate >= ALPHA_GO_THRESHOLDS.organizationUsageRate,
    ),
    minimumSummaryReopenRate: threshold(
      ALPHA_GO_THRESHOLDS.summaryReopenRate,
      summaryReopenRate,
      summaryReopenRate !== null &&
        summaryReopenRate >= ALPHA_GO_THRESHOLDS.summaryReopenRate,
    ),
    minimumIndependentCompletions: threshold(
      ALPHA_GO_THRESHOLDS.independentCompletionCount,
      independentCompletionCount,
      independentCompletionCount >=
        ALPHA_GO_THRESHOLDS.independentCompletionCount,
    ),
    noSev1Incidents: threshold(
      ALPHA_GO_THRESHOLDS.sev1Count,
      study.incidentCounts.sev1,
      study.incidentCounts.sev1 === ALPHA_GO_THRESHOLDS.sev1Count,
    ),
  };
  const allThresholdsPassed = Object.values(thresholds).every(
    (result) => result.passed,
  );

  return {
    schemaVersion: ALPHA_STUDY_SCHEMA_VERSION,
    decisionReadiness: complete ? "ready" : "not_ready",
    gateResult: complete
      ? allThresholdsPassed
        ? "go_eligible"
        : "thresholds_not_met"
      : "not_ready",
    metrics: {
      participantCount,
      qualifyingSessionCount,
      organizedQualifyingSessionCount,
      organizationUsageRate,
      organizedSessionsReopenedWithin7DaysCount,
      summaryReopenRate,
      independentCompletionCount,
      day7InterviewCount,
      day14InterviewCount,
      voluntaryAnonymousExportCount,
      incidentCounts: study.incidentCounts,
    },
    dataCompleteness: {
      ...dataCompleteness,
      complete,
    },
    thresholds,
  };
}

function completedAllFirstUseSteps(record) {
  return (
    record.configuredSecretReferenceIndependently &&
    record.createdRootQuestion &&
    record.createdAtLeastThreeBranches &&
    record.understoodSendingScope &&
    record.organizedSession &&
    record.openedSummarySourceLink &&
    record.generatedAndOpenedCanvas
  );
}

function sumBy(values, select) {
  return values.reduce((total, value) => total + select(value), 0);
}

function divideOrNull(numerator, denominator) {
  if (denominator === 0) return null;
  return Math.round((numerator / denominator) * 10_000) / 10_000;
}

function threshold(target, actual, passed) {
  return { target, actual, passed };
}
