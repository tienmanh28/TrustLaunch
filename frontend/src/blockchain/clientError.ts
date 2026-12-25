/** What went wrong, for callers that branch on it. The text of an error follows the visitor's language, so it is never compared. */
export type ClientErrorCode =
  | 'action_check' // The text was written for the visitor and may be shown as it is.
  | 'wallet_missing' | 'superseded_release'
  | 'wrong_chain' | 'session_changed' | 'coordinator_terms' | 'upload_failed'
  | 'check_failed' // A check before sending failed; the visitor can only read again and retry.
  | 'project_slug' | 'project_reviewer' | 'project_terms' | 'project_total'
  | 'metadata_incomplete' | 'metadata_count' | 'metadata_link' | 'metadata_unread' | 'metadata_mismatch' | 'metadata_too_large' | 'metadata_unusable';

/** An ordinary Error with a stable code. */
export const clientError = (code: ClientErrorCode, message: string) => Object.assign(new Error(message), {code});

export const hasErrorCode = (error: unknown, ...codes: ClientErrorCode[]): boolean =>
  error instanceof Error && codes.includes((error as {code?: unknown}).code as ClientErrorCode);
