import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';

vi.stubEnv('NEXT_PUBLIC_ROOT_DOMAIN', 'localhost:3000');
vi.mock('@/lib/supabase/session', () => ({
  refreshSession: async () => ({ cookies: [], userId: 'u1' }),
  applyCookies: (response: Response) => response,
}));
import { proxy } from '@/proxy';

const area = async (headers: Record<string, string>) =>
  (await proxy(new NextRequest('http://localhost:3000/', { headers }))).headers.get('x-middleware-request-x-impactos-host');

describe('which site a request belongs to', () => {
  it('uses the visited address when the server fetches its own page after a form redirect', async () => {
    expect(await area({ host: 'localhost:3000', 'x-forwarded-host': 'app.localhost:3000' })).toBe('app');
  });
  it('shows the marketing site on the plain address', async () => {
    expect(await area({ host: 'localhost:3000' })).toBe('site');
  });
  it('ignores the forwarded address when the request came from outside', async () => {
    expect(await area({ host: 'theimpactos.in', 'x-forwarded-host': 'app.localhost:3000' })).toBe('site');
  });
});
