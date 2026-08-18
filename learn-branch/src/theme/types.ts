import { z } from 'zod';

export const AppThemeSchema = z.enum(['watercolor', 'dark']);
export type AppTheme = z.infer<typeof AppThemeSchema>;
