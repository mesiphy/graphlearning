import {
  LearnBranchSettingsSchema,
  createDefaultSettings,
  type InstallationIdFactory,
  type LearnBranchSettings,
} from "../../settings/plugin-settings";

export interface PluginDataStore {
  loadData(): Promise<unknown>;
  saveData(data: unknown): Promise<void>;
}

export class SettingsRepository {
  constructor(
    private readonly store: PluginDataStore,
    private readonly createInstallationId?: InstallationIdFactory,
  ) {}

  async load(): Promise<LearnBranchSettings> {
    const persisted = await this.store.loadData();
    const result = LearnBranchSettingsSchema.safeParse(persisted);

    if (result.success) {
      return result.data;
    }

    const defaults = createDefaultSettings(this.createInstallationId);
    await this.store.saveData(defaults);
    return defaults;
  }

  async save(settings: LearnBranchSettings): Promise<LearnBranchSettings> {
    const validated = LearnBranchSettingsSchema.parse(settings);
    await this.store.saveData(validated);
    return validated;
  }
}
