import { describe, expect, it } from "vitest";

import {
  SettingsRepository,
  type PluginDataStore,
} from "../src/infrastructure/obsidian/settings-repository";
import {
  createDefaultSettings,
  type LearnBranchSettings,
} from "../src/settings/plugin-settings";

const INSTALLATION_ID = "11111111-1111-4111-8111-111111111111";
const UNTRUSTED_SENSITIVE_VALUE = [
  "sensitive",
  "untrusted",
  "value",
].join("-");

class FakeDataStore implements PluginDataStore {
  readonly saves: unknown[] = [];

  constructor(private data: unknown) {}

  async loadData(): Promise<unknown> {
    return this.data;
  }

  async saveData(data: unknown): Promise<void> {
    this.data = structuredClone(data);
    this.saves.push(structuredClone(data));
  }
}

describe("SettingsRepository", () => {
  it("creates and persists defaults for a new installation", async () => {
    const store = new FakeDataStore(null);
    const repository = new SettingsRepository(store, () => INSTALLATION_ID);

    const settings = await repository.load();

    expect(settings.installationId).toBe(INSTALLATION_ID);
    expect(settings.model).toBe("deepseek-v4-flash");
    expect(settings.organizerModel).toBe("deepseek-v4-flash");
    expect(store.saves).toEqual([settings]);
  });

  it("loads legacy settings without resetting the SecretStorage reference", async () => {
    const store = new FakeDataStore({
      schemaVersion: 1,
      installationId: INSTALLATION_ID,
      apiSecretName: "deepseek-primary",
      model: "deepseek-v4-flash",
      requestTimeoutMs: 45_000,
    });
    const repository = new SettingsRepository(store);

    await expect(repository.load()).resolves.toMatchObject({
      apiSecretName: "deepseek-primary",
      organizerModel: "deepseek-v4-flash",
    });
    expect(store.saves).toHaveLength(0);
  });

  it("restores valid settings without rewriting them", async () => {
    const persisted: LearnBranchSettings = {
      ...createDefaultSettings(() => INSTALLATION_ID),
      apiSecretName: "deepseek-primary",
      model: "deepseek-v4-pro",
    };
    const store = new FakeDataStore(persisted);
    const repository = new SettingsRepository(store);

    await expect(repository.load()).resolves.toEqual(persisted);
    expect(store.saves).toHaveLength(0);
  });

  it("purges unknown sensitive fields when damaged settings fall back", async () => {
    const store = new FakeDataStore({
      schemaVersion: 1,
      installationId: INSTALLATION_ID,
      apiSecretName: "deepseek-primary",
      apiKey: UNTRUSTED_SENSITIVE_VALUE,
      model: "deepseek-v4-flash",
      requestTimeoutMs: 45_000,
    });
    const repository = new SettingsRepository(store, () => INSTALLATION_ID);

    const settings = await repository.load();

    expect(settings.apiSecretName).toBe("");
    expect(JSON.stringify(store.saves)).not.toContain(
      UNTRUSTED_SENSITIVE_VALUE,
    );
    expect(store.saves).toEqual([settings]);
  });

  it("validates before saving", async () => {
    const store = new FakeDataStore(null);
    const repository = new SettingsRepository(store, () => INSTALLATION_ID);
    const settings = await repository.load();

    await repository.save({
      ...settings,
      apiSecretName: "deepseek-primary",
      model: "deepseek-v4-pro",
      organizerModel: "deepseek-v4-pro",
    });

    const latestSave = store.saves[store.saves.length - 1];
    expect(latestSave).toMatchObject({
      apiSecretName: "deepseek-primary",
      model: "deepseek-v4-pro",
      organizerModel: "deepseek-v4-pro",
    });
    expect(JSON.stringify(latestSave)).not.toContain("apiKey");
  });
});
