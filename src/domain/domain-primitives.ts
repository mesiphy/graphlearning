import { z } from "zod";

export const DOMAIN_SCHEMA_VERSION = 1 as const;

export const DomainUuidSchema = z.uuid();

export const IsoDateTimeSchema = z.iso.datetime({
  offset: true,
});

export const VaultPathSchema = z
  .string()
  .min(1)
  .max(1_024)
  .refine(isNormalizedVaultPath, "Vault path must be normalized and relative");

export function isNormalizedVaultPath(value: string): boolean {
  if (
    value.startsWith("/") ||
    value.endsWith("/") ||
    value.includes("\\") ||
    value.includes("//") ||
    /^[A-Za-z]:/.test(value) ||
    containsControlCharacter(value)
  ) {
    return false;
  }

  const segments = value.split("/");
  return segments.every(
    (segment) => segment !== "" && segment !== "." && segment !== "..",
  );
}

function containsControlCharacter(value: string): boolean {
  return Array.from(value).some((character) => {
    const codePoint = character.codePointAt(0);
    return codePoint !== undefined && (codePoint <= 31 || codePoint === 127);
  });
}

export function isChronological(createdAt: string, updatedAt: string): boolean {
  return Date.parse(createdAt) <= Date.parse(updatedAt);
}
