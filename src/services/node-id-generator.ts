import { DomainError } from "../domain/domain-errors";
import { DomainUuidSchema } from "../domain/domain-primitives";

export type DomainIdFactory = () => string;

export function createDomainId(
  factory: DomainIdFactory = () => crypto.randomUUID(),
): string {
  const result = DomainUuidSchema.safeParse(factory());
  if (!result.success) {
    throw new DomainError(
      "invalid_generated_id",
      "The ID generator did not return a valid UUID.",
    );
  }

  return result.data;
}

export function formatDisplayOrder(order: number): string {
  if (!Number.isSafeInteger(order) || order < 1) {
    throw new DomainError(
      "invalid_display_order",
      "Display order must be a positive safe integer.",
    );
  }

  return String(order).padStart(2, "0");
}
