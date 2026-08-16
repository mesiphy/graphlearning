import { MarkdownCodecError } from "../domain/domain-errors";
import {
  LearningNodeV1Schema,
  type LearningNodeV1,
} from "../domain/learning-node";
import {
  collectUnknownFrontmatterEntries,
  normalizeNewlines,
  parseMarkdownDocument,
  renderMarkdownDocument,
  type FrontmatterEntry,
  type FrontmatterScalar,
} from "./frontmatter-codec";

const NODE_FRONTMATTER_KEYS = new Set([
  "type",
  "schema_version",
  "learning_session",
  "node_id",
  "parent_id",
  "question_type",
  "learning_status",
  "generation_status",
  "request_id",
  "last_error",
  "attempt_count",
  "source_note",
  "model",
  "thinking_enabled",
  "prompt_tokens",
  "completion_tokens",
  "cache_hit_tokens",
  "cache_miss_tokens",
  "reasoning_tokens",
  "created_at",
  "updated_at",
]);

export const NODE_BOUNDARIES = {
  question: {
    start: "<!-- learnbranch:question:start -->",
    end: "<!-- learnbranch:question:end -->",
  },
  answer: {
    start: "<!-- learnbranch:answer:start -->",
    end: "<!-- learnbranch:answer:end -->",
  },
  sourceExcerpt: {
    start: "<!-- learnbranch:source-excerpt:start -->",
    end: "<!-- learnbranch:source-excerpt:end -->",
  },
  userNotes: {
    start: "<!-- learnbranch:user-notes:start -->",
    end: "<!-- learnbranch:user-notes:end -->",
  },
} as const;

export interface NodeCodecWarning {
  code: "legacy_headings_read_only" | "legacy_source_excerpt_frontmatter";
  message: string;
}

export interface ParsedNodeMarkdown {
  node: LearningNodeV1;
  format: "controlled-v1" | "legacy-headings";
  writable: boolean;
  warnings: readonly NodeCodecWarning[];
}

interface NodeBodyFields {
  question: string;
  answerMarkdown: string;
  sourceExcerpt?: string;
  userNotesMarkdown: string;
}

export function renderNodeMarkdown(value: LearningNodeV1): string {
  const result = LearningNodeV1Schema.safeParse(value);
  if (!result.success) {
    throw new MarkdownCodecError(
      "invalid_domain_data",
      "Cannot render an invalid learning node.",
    );
  }

  const node = result.data;
  assertNoReservedMarker([
    node.question,
    node.answerMarkdown,
    node.sourceExcerpt ?? "",
    node.userNotesMarkdown,
  ]);

  const entries = createNodeFrontmatterEntries(node);

  const body = [
    `# ${toReadableHeading(node.question)}`,
    "",
    "## 问题",
    "",
    renderRegion(NODE_BOUNDARIES.question, node.question),
    "",
    "## 回答",
    "",
    renderRegion(NODE_BOUNDARIES.answer, node.answerMarkdown),
    "",
    "## 来源摘录",
    "",
    renderRegion(NODE_BOUNDARIES.sourceExcerpt, node.sourceExcerpt ?? ""),
    "",
    "## 我的补充",
    "",
    renderRegion(NODE_BOUNDARIES.userNotes, node.userNotesMarkdown),
  ].join("\n");

  return renderMarkdownDocument(entries, body);
}

function createNodeFrontmatterEntries(node: LearningNodeV1): FrontmatterEntry[] {
  return [
    ["type", "learning-node"],
    ["schema_version", node.schemaVersion],
    ["learning_session", node.sessionId],
    ["node_id", node.id],
    ["parent_id", node.parentId],
    ["question_type", node.questionType],
    ["learning_status", node.learningStatus],
    ["generation_status", node.generationStatus],
    ["request_id", node.requestId],
    ["last_error", node.lastError],
    ["attempt_count", node.attemptCount],
    ["source_note", node.sourceNotePath],
    ["model", node.model],
    ["thinking_enabled", node.thinkingEnabled],
    ["prompt_tokens", node.usage?.promptTokens],
    ["completion_tokens", node.usage?.completionTokens],
    ["cache_hit_tokens", node.usage?.cacheHitTokens],
    ["cache_miss_tokens", node.usage?.cacheMissTokens],
    ["reasoning_tokens", node.usage?.reasoningTokens],
    ["created_at", node.createdAt],
    ["updated_at", node.updatedAt],
  ];
}

export function updateNodeMarkdown(
  markdown: string,
  value: LearningNodeV1,
): string {
  const current = parseNodeMarkdown(markdown);
  if (!current.writable) {
    throw new MarkdownCodecError(
      "legacy_format_invalid",
      "Legacy node Markdown is read-only until it is explicitly repaired.",
    );
  }

  const result = LearningNodeV1Schema.safeParse(value);
  if (!result.success) {
    throw new MarkdownCodecError(
      "invalid_domain_data",
      "Cannot update a learning node with invalid data.",
    );
  }
  const node = result.data;
  assertNoReservedMarker([
    node.question,
    node.answerMarkdown,
    node.sourceExcerpt ?? "",
    node.userNotesMarkdown,
  ]);

  const document = parseMarkdownDocument(markdown);
  const entries = [
    ...createNodeFrontmatterEntries(node),
    ...collectUnknownFrontmatterEntries(document.frontmatter, NODE_FRONTMATTER_KEYS),
  ];
  let body = document.body;
  body = replaceRegion(body, NODE_BOUNDARIES.question, node.question);
  body = replaceRegion(body, NODE_BOUNDARIES.answer, node.answerMarkdown);
  body = replaceRegion(body, NODE_BOUNDARIES.sourceExcerpt, node.sourceExcerpt ?? "");
  body = replaceRegion(body, NODE_BOUNDARIES.userNotes, node.userNotesMarkdown);
  if (body.startsWith("\n")) body = body.slice(1);
  return renderMarkdownDocument(entries, body);
}

export function parseNodeMarkdown(markdown: string): ParsedNodeMarkdown {
  const document = parseMarkdownDocument(markdown);
  assertSchemaVersion(document.frontmatter);

  const hasAnyBoundary = document.body.includes("<!-- learnbranch:");
  const warnings: NodeCodecWarning[] = [];
  let fields: NodeBodyFields;
  let format: ParsedNodeMarkdown["format"];

  if (hasAnyBoundary) {
    if (document.frontmatter.type !== "learning-node") {
      throw new MarkdownCodecError(
        "invalid_frontmatter",
        "Controlled node Markdown requires type learning-node.",
      );
    }
    fields = parseControlledBody(document.body);
    format = "controlled-v1";
  } else {
    if (
      document.frontmatter.type !== undefined &&
      document.frontmatter.type !== "learning-node"
    ) {
      throw new MarkdownCodecError(
        "invalid_frontmatter",
        "Markdown document is not a learning node.",
      );
    }
    fields = parseLegacyBody(document.body);
    format = "legacy-headings";
    warnings.push({
      code: "legacy_headings_read_only",
      message: "Legacy heading format was parsed read-only; repair is required before writing.",
    });

    if (
      fields.sourceExcerpt === undefined &&
      typeof document.frontmatter.source_excerpt === "string" &&
      document.frontmatter.source_excerpt.trim() !== ""
    ) {
      fields.sourceExcerpt = document.frontmatter.source_excerpt;
      warnings.push({
        code: "legacy_source_excerpt_frontmatter",
        message: "Legacy source_excerpt frontmatter was read without rewriting the file.",
      });
    }
  }

  const candidate = mapNodeCandidate(document.frontmatter, fields);
  const result = LearningNodeV1Schema.safeParse(candidate);
  if (!result.success) {
    throw new MarkdownCodecError(
      "invalid_domain_data",
      "Node Markdown does not satisfy the v1 domain schema.",
    );
  }

  return {
    node: result.data,
    format,
    writable: format === "controlled-v1",
    warnings,
  };
}

function mapNodeCandidate(
  frontmatter: Readonly<Record<string, FrontmatterScalar>>,
  fields: NodeBodyFields,
): Record<string, unknown> {
  const candidate: Record<string, unknown> = {
    schemaVersion: frontmatter.schema_version,
    id: frontmatter.node_id,
    sessionId: frontmatter.learning_session,
    parentId: frontmatter.parent_id,
    question: fields.question,
    answerMarkdown: fields.answerMarkdown,
    userNotesMarkdown: fields.userNotesMarkdown,
    questionType: frontmatter.question_type,
    learningStatus: frontmatter.learning_status,
    generationStatus: frontmatter.generation_status,
    attemptCount: frontmatter.attempt_count,
    createdAt: frontmatter.created_at,
    updatedAt: frontmatter.updated_at,
    model: frontmatter.model,
    thinkingEnabled: frontmatter.thinking_enabled,
  };

  if (fields.sourceExcerpt !== undefined) {
    candidate.sourceExcerpt = fields.sourceExcerpt;
  }
  copyOptional(frontmatter, "request_id", candidate, "requestId");
  copyOptional(frontmatter, "last_error", candidate, "lastError");
  copyOptional(frontmatter, "source_note", candidate, "sourceNotePath");

  const tokenKeys = [
    "prompt_tokens",
    "completion_tokens",
    "cache_hit_tokens",
    "cache_miss_tokens",
    "reasoning_tokens",
  ] as const;
  if (tokenKeys.some((key) => frontmatter[key] !== undefined)) {
    const usage: Record<string, unknown> = {
      promptTokens: frontmatter.prompt_tokens,
      completionTokens: frontmatter.completion_tokens,
    };
    copyOptional(frontmatter, "cache_hit_tokens", usage, "cacheHitTokens");
    copyOptional(frontmatter, "cache_miss_tokens", usage, "cacheMissTokens");
    copyOptional(frontmatter, "reasoning_tokens", usage, "reasoningTokens");
    candidate.usage = usage;
  }

  return candidate;
}

function parseControlledBody(body: string): NodeBodyFields {
  const question = extractRegion(body, NODE_BOUNDARIES.question);
  const answerMarkdown = extractRegion(body, NODE_BOUNDARIES.answer);
  const sourceExcerpt = extractRegion(body, NODE_BOUNDARIES.sourceExcerpt);
  const userNotesMarkdown = extractRegion(body, NODE_BOUNDARIES.userNotes);

  const orderedMarkers = [
    NODE_BOUNDARIES.question.start,
    NODE_BOUNDARIES.question.end,
    NODE_BOUNDARIES.answer.start,
    NODE_BOUNDARIES.answer.end,
    NODE_BOUNDARIES.sourceExcerpt.start,
    NODE_BOUNDARIES.sourceExcerpt.end,
    NODE_BOUNDARIES.userNotes.start,
    NODE_BOUNDARIES.userNotes.end,
  ];
  let previousIndex = -1;
  for (const marker of orderedMarkers) {
    const index = body.indexOf(marker);
    if (index <= previousIndex) {
      throw new MarkdownCodecError(
        "damaged_boundaries",
        "Node controlled boundaries are out of order.",
      );
    }
    previousIndex = index;
  }

  let bodyWithoutKnownMarkers = body;
  for (const marker of orderedMarkers) {
    bodyWithoutKnownMarkers = bodyWithoutKnownMarkers.replace(marker, "");
  }
  if (bodyWithoutKnownMarkers.includes("<!-- learnbranch:")) {
    throw new MarkdownCodecError(
      "damaged_boundaries",
      "Node Markdown contains an unknown or malformed LearnBranch boundary.",
    );
  }

  return {
    question,
    answerMarkdown,
    sourceExcerpt: sourceExcerpt.trim() === "" ? undefined : sourceExcerpt,
    userNotesMarkdown,
  };
}

function extractRegion(
  body: string,
  boundary: { readonly start: string; readonly end: string },
): string {
  const startIndex = body.indexOf(boundary.start);
  const endIndex = body.indexOf(boundary.end);
  if (
    startIndex < 0 ||
    endIndex < 0 ||
    endIndex < startIndex ||
    body.indexOf(boundary.start, startIndex + boundary.start.length) >= 0 ||
    body.indexOf(boundary.end, endIndex + boundary.end.length) >= 0
  ) {
    throw new MarkdownCodecError(
      "damaged_boundaries",
      "Node controlled boundaries are missing, duplicated, or malformed.",
    );
  }

  let content = body.slice(startIndex + boundary.start.length, endIndex);
  if (content.startsWith("\n")) content = content.slice(1);
  if (content.endsWith("\n")) content = content.slice(0, -1);
  return content;
}

function parseLegacyBody(body: string): NodeBodyFields {
  const sections = extractLegacySections(body);
  const question = sections.get("问题");
  const answerMarkdown = sections.get("回答");
  if (question === undefined || answerMarkdown === undefined) {
    throw new MarkdownCodecError(
      "legacy_format_invalid",
      "Legacy node Markdown requires question and answer headings.",
    );
  }

  const sourceExcerpt = sections.get("来源摘录");
  return {
    question,
    answerMarkdown,
    sourceExcerpt:
      sourceExcerpt === undefined || sourceExcerpt.trim() === ""
        ? undefined
        : sourceExcerpt,
    userNotesMarkdown: sections.get("我的补充") ?? "",
  };
}

function extractLegacySections(body: string): Map<string, string> {
  const lines = normalizeNewlines(body).split("\n");
  const headings: Array<{ name: string; line: number }> = [];
  for (const [line, value] of lines.entries()) {
    const match = /^##[ \t]+(.+?)[ \t]*$/u.exec(value);
    if (match?.[1] !== undefined) headings.push({ name: match[1], line });
  }

  const sections = new Map<string, string>();
  for (const [index, heading] of headings.entries()) {
    if (sections.has(heading.name)) {
      throw new MarkdownCodecError(
        "legacy_format_invalid",
        "Legacy node Markdown contains duplicate headings.",
      );
    }
    const nextLine = headings[index + 1]?.line ?? lines.length;
    const contentLines = lines.slice(heading.line + 1, nextLine);
    while (contentLines[0]?.trim() === "") contentLines.shift();
    while (contentLines[contentLines.length - 1]?.trim() === "") contentLines.pop();
    sections.set(heading.name, contentLines.join("\n"));
  }
  return sections;
}

function assertSchemaVersion(frontmatter: Readonly<Record<string, FrontmatterScalar>>): void {
  const version = frontmatter.schema_version;
  if (typeof version !== "number" || !Number.isInteger(version)) {
    throw new MarkdownCodecError(
      "invalid_frontmatter",
      "Node schema_version must be an integer.",
    );
  }
  if (version !== 1) {
    throw new MarkdownCodecError(
      "unsupported_schema_version",
      "Node schema version is not supported.",
    );
  }
}

function assertNoReservedMarker(values: readonly string[]): void {
  if (values.some((value) => /<!--\s*learnbranch:/iu.test(value))) {
    throw new MarkdownCodecError(
      "reserved_marker_in_content",
      "Node content contains a reserved LearnBranch marker.",
    );
  }
}

function renderRegion(
  boundary: { readonly start: string; readonly end: string },
  content: string,
): string {
  return `${boundary.start}\n${normalizeNewlines(content)}\n${boundary.end}`;
}

function replaceRegion(
  body: string,
  boundary: { readonly start: string; readonly end: string },
  content: string,
): string {
  const startIndex = body.indexOf(boundary.start);
  const endIndex = body.indexOf(boundary.end, startIndex + boundary.start.length);
  if (startIndex < 0 || endIndex < 0) {
    throw new MarkdownCodecError(
      "damaged_boundaries",
      "Node controlled boundaries cannot be updated safely.",
    );
  }

  const contentStart = startIndex + boundary.start.length;
  return `${body.slice(0, contentStart)}\n${normalizeNewlines(content)}\n${body.slice(endIndex)}`;
}

function toReadableHeading(question: string): string {
  const firstNonBlankLine = normalizeNewlines(question)
    .split("\n")
    .find((line) => line.trim() !== "")
    ?.trim();
  const withoutHeadingMarker = firstNonBlankLine?.replace(/^#+\s*/u, "") ?? "";
  const codePoints = Array.from(withoutHeadingMarker || "Learning node");
  return codePoints.slice(0, 120).join("");
}

function copyOptional(
  source: Readonly<Record<string, FrontmatterScalar>>,
  sourceKey: string,
  target: Record<string, unknown>,
  targetKey: string,
): void {
  const value = source[sourceKey];
  if (value !== undefined && value !== null) target[targetKey] = value;
}
