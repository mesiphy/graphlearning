import { MarkdownCodecError } from "../domain/domain-errors";

export type FrontmatterScalar = string | number | boolean | null;
export type FrontmatterEntry = readonly [string, FrontmatterScalar | undefined];

export interface ParsedMarkdownDocument {
  frontmatter: Readonly<Record<string, FrontmatterScalar>>;
  body: string;
}

export function parseMarkdownDocument(markdown: string): ParsedMarkdownDocument {
  const normalized = normalizeNewlines(markdown).replace(/^\uFEFF/u, "");
  const lines = normalized.split("\n");
  if (lines[0] !== "---") {
    throw new MarkdownCodecError(
      "missing_frontmatter",
      "Markdown document does not start with frontmatter.",
    );
  }

  const closingIndex = lines.indexOf("---", 1);
  if (closingIndex < 0) {
    throw new MarkdownCodecError(
      "missing_frontmatter",
      "Markdown frontmatter is not closed.",
    );
  }

  const frontmatter: Record<string, FrontmatterScalar> = {};
  for (const line of lines.slice(1, closingIndex)) {
    if (line.trim() === "" || line.trimStart().startsWith("#")) continue;

    const colonIndex = line.indexOf(":");
    if (colonIndex <= 0) {
      throw new MarkdownCodecError(
        "invalid_frontmatter",
        "Frontmatter contains a malformed scalar entry.",
      );
    }

    const key = line.slice(0, colonIndex).trim();
    if (
      !/^[a-z][a-z0-9_]*$/u.test(key) ||
      Object.prototype.hasOwnProperty.call(frontmatter, key)
    ) {
      throw new MarkdownCodecError(
        "invalid_frontmatter",
        "Frontmatter contains an invalid or duplicate key.",
      );
    }

    frontmatter[key] = parseScalar(line.slice(colonIndex + 1).trim());
  }

  return {
    frontmatter,
    body: lines.slice(closingIndex + 1).join("\n"),
  };
}

export function renderMarkdownDocument(
  entries: readonly FrontmatterEntry[],
  body: string,
): string {
  const seen = new Set<string>();
  const frontmatterLines: string[] = [];

  for (const [key, value] of entries) {
    if (value === undefined) continue;
    if (!/^[a-z][a-z0-9_]*$/u.test(key) || seen.has(key)) {
      throw new MarkdownCodecError(
        "invalid_frontmatter",
        "Cannot render an invalid or duplicate frontmatter key.",
      );
    }
    seen.add(key);
    frontmatterLines.push(`${key}: ${renderScalar(value)}`);
  }

  const normalizedBody = normalizeNewlines(body);
  const trailingNewline = normalizedBody.endsWith("\n") ? "" : "\n";
  return `---\n${frontmatterLines.join("\n")}\n---\n\n${normalizedBody}${trailingNewline}`;
}

export function collectUnknownFrontmatterEntries(
  frontmatter: Readonly<Record<string, FrontmatterScalar>>,
  knownKeys: ReadonlySet<string>,
): FrontmatterEntry[] {
  return Object.entries(frontmatter)
    .filter(([key]) => !knownKeys.has(key))
    .map(([key, value]) => [key, value] as const);
}

export function normalizeNewlines(value: string): string {
  return value.replace(/\r\n?/gu, "\n");
}

function parseScalar(source: string): FrontmatterScalar {
  if (source === "null" || source === "~") return null;
  if (source === "true") return true;
  if (source === "false") return false;

  if (source.startsWith('"')) {
    try {
      const parsed = JSON.parse(source) as unknown;
      if (typeof parsed === "string") return parsed;
    } catch {
      // Converted below into a stable codec error.
    }
    throw new MarkdownCodecError(
      "invalid_frontmatter",
      "Frontmatter contains an invalid quoted string.",
    );
  }

  if (source.startsWith("'")) {
    if (!source.endsWith("'") || source.length < 2) {
      throw new MarkdownCodecError(
        "invalid_frontmatter",
        "Frontmatter contains an invalid quoted string.",
      );
    }
    return source.slice(1, -1).replace(/''/gu, "'");
  }

  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/u.test(source)) {
    const value = Number(source);
    if (Number.isFinite(value)) return value;
  }

  if (source.startsWith("[") || source.startsWith("{") || source.startsWith("&")) {
    throw new MarkdownCodecError(
      "invalid_frontmatter",
      "Frontmatter collections and aliases are not supported.",
    );
  }

  return source;
}

function renderScalar(value: FrontmatterScalar): string {
  if (typeof value === "string") return JSON.stringify(value);
  if (value === null) return "null";
  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new MarkdownCodecError(
      "invalid_frontmatter",
      "Frontmatter numbers must be finite.",
    );
  }
  return String(value);
}
