import { invoke } from '@tauri-apps/api/core';
import {
  CanvasExportResponseSchema,
  LegacyImportPreviewSchema,
  LegacyImportResponseSchema,
  type CanvasExportResponse,
  type LegacyImportPreview,
  type LegacyImportResponse,
} from '../types';

const LOCK_OWNER = 'learnbranch-frontend';

export async function exportSessionCanvas(sessionId: string): Promise<CanvasExportResponse> {
  const response = await invoke<unknown>('export_session_canvas', {
    sessionId,
    owner: LOCK_OWNER,
  });
  return CanvasExportResponseSchema.parse(response);
}

export async function scanLegacyImport(sourcePath: string): Promise<LegacyImportPreview> {
  const response = await invoke<unknown>('scan_legacy_import', { sourcePath });
  return LegacyImportPreviewSchema.parse(response);
}

export async function importLegacySessions(
  sourcePath: string,
  expectedFingerprint: string
): Promise<LegacyImportResponse> {
  const response = await invoke<unknown>('import_legacy_sessions', {
    sourcePath,
    expectedFingerprint,
  });
  return LegacyImportResponseSchema.parse(response);
}
