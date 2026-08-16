import type { SecretStorage } from "obsidian";

import type { SecretProvider } from "../../application/ports/secret-provider";

type SecretReader = Pick<SecretStorage, "getSecret">;

export class ObsidianSecretProvider implements SecretProvider {
  constructor(
    private readonly secretStorage: SecretReader,
    private readonly getSecretName: () => string,
  ) {}

  getApiKey(): string | null {
    const secretName = this.getSecretName().trim();
    if (secretName === "") {
      return null;
    }

    return this.secretStorage.getSecret(secretName);
  }
}
