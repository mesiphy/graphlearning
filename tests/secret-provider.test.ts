import { describe, expect, it, vi } from "vitest";

import { ObsidianSecretProvider } from "../src/infrastructure/obsidian/secret-provider";

describe("ObsidianSecretProvider", () => {
  it("resolves the secret value by the persisted reference name", () => {
    const inMemoryValue = ["in", "memory", "only", "value"].join("-");
    const getSecret = vi.fn((name: string) =>
      name === "deepseek-primary" ? inMemoryValue : null,
    );
    const provider = new ObsidianSecretProvider(
      { getSecret },
      () => "deepseek-primary",
    );

    expect(provider.getApiKey()).toBe(inMemoryValue);
    expect(getSecret).toHaveBeenCalledWith("deepseek-primary");
  });

  it("does not query SecretStorage when no reference is configured", () => {
    const getSecret = vi.fn(() => "unexpected");
    const provider = new ObsidianSecretProvider({ getSecret }, () => "  ");

    expect(provider.getApiKey()).toBeNull();
    expect(getSecret).not.toHaveBeenCalled();
  });
});
