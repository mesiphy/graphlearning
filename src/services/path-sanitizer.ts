import { DomainError } from "../domain/domain-errors";
import { isNormalizedVaultPath } from "../domain/domain-primitives";
import { formatDisplayOrder } from "./node-id-generator";

const DEFAULT_SLUG = "untitled";
const MAX_SLUG_CODE_POINTS = 64;
const WINDOWS_RESERVED_NAME = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
const INVALID_CROSS_PLATFORM_CHARACTERS = /[<>:"|?*]/;

export type VaultPathExists = (path: string) => boolean | Promise<boolean>;

export function slugifyTitle(title: string): string {
  const normalized = title.normalize("NFKC").toLocaleLowerCase("en-US");
  const tokens = normalized.match(/[\p{Letter}\p{Number}]+/gu) ?? [];
  let slug = tokens.join("-");

  if (slug === "") {
    slug = DEFAULT_SLUG;
  }

  slug = Array.from(slug)
    .slice(0, MAX_SLUG_CODE_POINTS)
    .join("")
    .replace(/-+$/u, "");

  if (slug === "") {
    slug = DEFAULT_SLUG;
  }

  if (WINDOWS_RESERVED_NAME.test(slug)) {
    slug = `note-${slug}`;
  }

  return slug;
}

export function normalizeVaultPath(input: string): string {
  const trimmed = input.trim();
  if (trimmed === "" || trimmed.startsWith("/") || /^[A-Za-z]:[\\/]/.test(trimmed)) {
    throw new DomainError(
      "invalid_vault_path",
      "Vault paths must be non-empty relative paths.",
    );
  }

  const segments: string[] = [];
  for (const rawSegment of trimmed.replace(/\\/g, "/").split("/")) {
    const segment = rawSegment.trim();
    if (segment === "" || segment === ".") continue;
    if (segment === "..") {
      throw new DomainError(
        "invalid_vault_path",
        "Vault paths cannot traverse to a parent directory.",
      );
    }
    if (
      INVALID_CROSS_PLATFORM_CHARACTERS.test(segment) ||
      containsControlCharacter(segment)
    ) {
      throw new DomainError(
        "invalid_vault_path",
        "Vault paths contain unsupported characters.",
      );
    }

    segments.push(segment);
  }

  const normalized = segments.join("/");
  if (!isNormalizedVaultPath(normalized)) {
    throw new DomainError("invalid_vault_path", "Vault path normalization failed.");
  }

  return normalized;
}

function containsControlCharacter(value: string): boolean {
  return Array.from(value).some((character) => {
    const codePoint = character.codePointAt(0);
    return codePoint !== undefined && (codePoint <= 31 || codePoint === 127);
  });
}

export function joinVaultPath(...parts: string[]): string {
  if (parts.length === 0) {
    throw new DomainError("invalid_vault_path", "At least one Vault path is required.");
  }

  return normalizeVaultPath(parts.join("/"));
}

export function createNodeFileName(order: number, question: string): string {
  return `${formatDisplayOrder(order)}-${slugifyTitle(question)}.md`;
}

export function createSessionFolderName(
  createdAt: Date | string,
  title: string,
): string {
  const { year, month, day } = readSessionDate(createdAt);
  return `${year}-${month}-${day}-${slugifyTitle(title)}`;
}

function readSessionDate(createdAt: Date | string): {
  readonly year: string;
  readonly month: string;
  readonly day: string;
} {
  if (createdAt instanceof Date) {
    if (Number.isNaN(createdAt.getTime())) {
      throw new DomainError("invalid_vault_path", "Session date is invalid.");
    }

    return {
      year: String(createdAt.getFullYear()).padStart(4, "0"),
      month: String(createdAt.getMonth() + 1).padStart(2, "0"),
      day: String(createdAt.getDate()).padStart(2, "0"),
    };
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})T/u.exec(createdAt);
  if (match?.[1] === undefined || match[2] === undefined || match[3] === undefined) {
    throw new DomainError("invalid_vault_path", "Session date is invalid.");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const candidate = new Date(Date.UTC(year, month - 1, day));
  if (
    candidate.getUTCFullYear() !== year ||
    candidate.getUTCMonth() + 1 !== month ||
    candidate.getUTCDate() !== day
  ) {
    throw new DomainError("invalid_vault_path", "Session date is invalid.");
  }

  return { year: match[1], month: match[2], day: match[3] };
}

export async function resolveFilePathConflict(
  desiredPath: string,
  exists: VaultPathExists,
  maximumSuffix = 999,
): Promise<string> {
  return resolvePathConflict(desiredPath, exists, maximumSuffix, true);
}

export async function resolveFolderPathConflict(
  desiredPath: string,
  exists: VaultPathExists,
  maximumSuffix = 999,
): Promise<string> {
  return resolvePathConflict(desiredPath, exists, maximumSuffix, false);
}

async function resolvePathConflict(
  desiredPath: string,
  exists: VaultPathExists,
  maximumSuffix: number,
  preserveExtension: boolean,
): Promise<string> {
  const normalized = normalizeVaultPath(desiredPath);
  if (!(await exists(normalized))) return normalized;

  const slashIndex = normalized.lastIndexOf("/");
  const directory = slashIndex >= 0 ? normalized.slice(0, slashIndex + 1) : "";
  const name = slashIndex >= 0 ? normalized.slice(slashIndex + 1) : normalized;
  const dotIndex = preserveExtension ? name.lastIndexOf(".") : -1;
  const hasExtension = dotIndex > 0;
  const stem = hasExtension ? name.slice(0, dotIndex) : name;
  const extension = hasExtension ? name.slice(dotIndex) : "";

  for (let suffix = 2; suffix <= maximumSuffix; suffix += 1) {
    const candidate = `${directory}${stem}-${suffix}${extension}`;
    if (!(await exists(candidate))) return candidate;
  }

  throw new DomainError(
    "path_conflict_limit",
    "No available Vault path was found within the conflict limit.",
  );
}
