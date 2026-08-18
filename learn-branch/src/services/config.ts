import { invoke } from '@tauri-apps/api/core';
import { z } from 'zod';
import { AppThemeSchema, type AppTheme } from '../theme/types';

export { AppThemeSchema } from '../theme/types';
export type { AppTheme } from '../theme/types';

export const AppConfigSchema = z.object({
  vaultPath: z.string().nullable().optional(),
  apiKeyConfigured: z.boolean(),
  theme: AppThemeSchema,
  lastOpenedSession: z.string().nullable().optional(),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;

export async function getConfig(): Promise<AppConfig> {
  return AppConfigSchema.parse(await invoke<unknown>('get_config'));
}

export async function setVaultPath(path: string): Promise<void> {
  await invoke('set_vault_path', { path });
}

export async function setTheme(theme: AppTheme): Promise<void> {
  await invoke('set_theme', { theme });
}

export async function setApiKey(apiKey: string): Promise<void> {
  await invoke('set_api_key', { apiKey });
}

export async function clearApiKey(): Promise<void> {
  await invoke('clear_api_key');
}

export async function testApiConnection(): Promise<string> {
  return invoke<string>('test_deepseek_api');
}
