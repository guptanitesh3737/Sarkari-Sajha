/** Shared messages for auth / rate-limit responses from the API. */
export const SIGN_IN_REQUIRED_MESSAGE = 'Please sign in to use this feature.';
export const AI_LIMIT_MESSAGE = 'Daily AI limit reached. Please try again tomorrow.';

/** Returns a user-facing message for 401/429 responses, or null for any other status. */
export function apiAuthOrLimitMessage(res: { status: number } | null | undefined): string | null {
  if (!res) return null;
  if (res.status === 401) return SIGN_IN_REQUIRED_MESSAGE;
  if (res.status === 429) return AI_LIMIT_MESSAGE;
  return null;
}
