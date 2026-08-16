import { MarkdownCodecError } from "../domain/domain-errors";
import {
  LearningSessionV1Schema,
  type LearningSessionV1,
} from "../domain/learning-session";
import {
  collectUnknownFrontmatterEntries,
  parseMarkdownDocument,
  renderMarkdownDocument,
  type FrontmatterEntry,
  type FrontmatterScalar,
} from "./frontmatter-codec";

const SESSION_FRONTMATTER_KEYS = new Set([
  "type",
  "schema_version",
  "session_id",
  "title",
  "root_node_id",
  "status",
  "source_note",
  "latest_summary",
  "latest_canvas",
  "created_at",
  "updated_at",
]);

export function renderSessionMarkdown(value: LearningSessionV1): string {
  const result = LearningSessionV1Schema.safeParse(value);
  if (!result.success) {
    throw new MarkdownCodecError(
      "invalid_domain_data",
      "Cannot render an invalid learning session.",
    );
  }

  const session = result.data;
  const entries = createSessionFrontmatterEntries(session);
  const body = `# ${session.title}\n\n本文件记录 LearnBranch 会话元数据。问题与回答保存在 \`nodes/\` 中。`;
  return renderMarkdownDocument(entries, body);
}

export function updateSessionMarkdown(
  markdown: string,
  value: LearningSessionV1,
): string {
  parseSessionMarkdown(markdown);
  const result = LearningSessionV1Schema.safeParse(value);
  if (!result.success) {
    throw new MarkdownCodecError(
      "invalid_domain_data",
      "Cannot update a learning session with invalid data.",
    );
  }

  const document = parseMarkdownDocument(markdown);
  const entries = [
    ...createSessionFrontmatterEntries(result.data),
    ...collectUnknownFrontmatterEntries(
      document.frontmatter,
      SESSION_FRONTMATTER_KEYS,
    ),
  ];
  const body = document.body.startsWith("\n")
    ? document.body.slice(1)
    : document.body;
  return renderMarkdownDocument(entries, body);
}

function createSessionFrontmatterEntries(
  session: LearningSessionV1,
): FrontmatterEntry[] {
  return [
    ["type", "learning-session"],
    ["schema_version", session.schemaVersion],
    ["session_id", session.id],
    ["title", session.title],
    ["root_node_id", session.rootNodeId],
    ["status", session.status],
    ["source_note", session.sourceNotePath],
    ["latest_summary", session.latestSummaryPath],
    ["latest_canvas", session.latestCanvasPath],
    ["created_at", session.createdAt],
    ["updated_at", session.updatedAt],
  ];
}

export function parseSessionMarkdown(markdown: string): LearningSessionV1 {
  const document = parseMarkdownDocument(markdown);
  assertSchemaVersion(document.frontmatter);
  if (document.frontmatter.type !== "learning-session") {
    throw new MarkdownCodecError(
      "invalid_frontmatter",
      "Markdown document is not a learning session.",
    );
  }

  const candidate: Record<string, unknown> = {
    schemaVersion: document.frontmatter.schema_version,
    id: document.frontmatter.session_id,
    title: document.frontmatter.title,
    rootNodeId: document.frontmatter.root_node_id,
    status: document.frontmatter.status,
    createdAt: document.frontmatter.created_at,
    updatedAt: document.frontmatter.updated_at,
  };
  copyOptionalString(document.frontmatter, "source_note", candidate, "sourceNotePath");
  copyOptionalString(
    document.frontmatter,
    "latest_summary",
    candidate,
    "latestSummaryPath",
  );
  copyOptionalString(
    document.frontmatter,
    "latest_canvas",
    candidate,
    "latestCanvasPath",
  );

  const result = LearningSessionV1Schema.safeParse(candidate);
  if (!result.success) {
    throw new MarkdownCodecError(
      "invalid_domain_data",
      "Session frontmatter does not satisfy the v1 domain schema.",
    );
  }

  return result.data;
}

function assertSchemaVersion(frontmatter: Readonly<Record<string, FrontmatterScalar>>): void {
  const version = frontmatter.schema_version;
  if (typeof version !== "number" || !Number.isInteger(version)) {
    throw new MarkdownCodecError(
      "invalid_frontmatter",
      "Session schema_version must be an integer.",
    );
  }
  if (version !== 1) {
    throw new MarkdownCodecError(
      "unsupported_schema_version",
      "Session schema version is not supported.",
    );
  }
}

function copyOptionalString(
  source: Readonly<Record<string, FrontmatterScalar>>,
  sourceKey: string,
  target: Record<string, unknown>,
  targetKey: string,
): void {
  const value = source[sourceKey];
  if (value !== undefined && value !== null) target[targetKey] = value;
}
