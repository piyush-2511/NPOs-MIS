import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';
import { afterEach, expect, test, vi } from 'vitest';
import { authServiceError } from '@/lib/auth/service-error';

afterEach(() => vi.restoreAllMocks());

test('an unreachable auth service is reported and logged', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(authServiceError(new AuthRetryableFetchError('fetch failed', 0))).toBe('serviceUnavailable');
  expect(log).toHaveBeenCalledOnce();
});

test('rate limits are recognised; user mistakes are left to the caller', () => {
  expect(authServiceError(new AuthApiError('email rate limit exceeded', 429, 'over_email_send_rate_limit'))).toBe('rateLimited');
  expect(authServiceError(new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'))).toBeNull();
  expect(authServiceError(null)).toBeNull();
});
