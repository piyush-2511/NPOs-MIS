import { AuthRetryableFetchError, AuthSessionMissingError } from '@supabase/supabase-js';
import { beforeEach, expect, it, vi } from 'vitest';

const getUser = vi.fn();
vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => ({ supabaseServer: async () => ({ auth: { getUser } }) }));
beforeEach(() => vi.resetModules());

it('does not treat a lost connection as signed out', async () => {
  getUser.mockResolvedValue({ data: { user: null }, error: new AuthRetryableFetchError('fetch failed', 0) });
  const { getCurrentUser } = await import('@/lib/auth/user');
  await expect(getCurrentUser()).rejects.toThrow('fetch failed');
});

it('answers null when there is no session', async () => {
  getUser.mockResolvedValue({ data: { user: null }, error: new AuthSessionMissingError() });
  const { getCurrentUser } = await import('@/lib/auth/user');
  expect(await getCurrentUser()).toBeNull();
});
