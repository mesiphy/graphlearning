export interface SecretProvider {
  getApiKey(): string | null;
}
