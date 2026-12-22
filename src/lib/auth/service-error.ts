import { isAuthRetryableFetchError } from '@supabase/supabase-js';

/**
 * Problems with the auth service itself, as opposed to what the user typed. Returns an `auth.errors` key, or null when
 * the caller should interpret the error. An unreachable service (paused project, wrong URL, DNS or network failure) is
 * logged with its cause: otherwise it looks like a wrong password or an unexplained failure.
 */
export function authServiceError(error: unknown): 'serviceUnavailable' | 'rateLimited' | null {
  if (!error || typeof error !== 'object') return null;
  if (isAuthRetryableFetchError(error)) {
    console.error(
      `[auth] Supabase Auth is unreachable (${error.message}). Check that NEXT_PUBLIC_SUPABASE_URL is correct and the project is not paused or deleted.`,
    );
    return 'serviceUnavailable';
  }
  return (error as { status?: number }).status === 429 ? 'rateLimited' : null;
}
