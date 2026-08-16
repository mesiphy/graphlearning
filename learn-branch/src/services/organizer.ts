import { invoke } from '@tauri-apps/api/core';
import type { OrganizeSessionRequest, OrganizeSessionResponse } from '../types';

/**
 * Organize a learning session and generate a structured summary
 *
 * This calls the AI to analyze the session tree and extract:
 * - Recommended learning order
 * - Core insights with sources
 * - Unresolved questions
 *
 * The summary is saved to outputs/summary-{sessionId}-{timestamp}.md
 */
export async function organizeSession(
  request: OrganizeSessionRequest,
  owner: string = 'learnbranch-frontend'
): Promise<OrganizeSessionResponse> {
  return invoke<OrganizeSessionResponse>('organize_session', {
    request,
    owner,
  });
}

/**
 * Save a failed organization attempt for debugging
 *
 * Stores the raw API response and error message to outputs/_failed/
 */
export async function saveFailedOrganization(
  sessionId: string,
  errorMessage: string,
  rawResponse: string,
  owner: string = 'frontend'
): Promise<string> {
  return invoke<string>('save_failed_organization', {
    sessionId,
    errorMessage,
    rawResponse,
    owner,
  });
}
