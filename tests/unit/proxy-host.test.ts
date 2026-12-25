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
  it('trusts one of our own addresses over the forwarded one', async () => {
    expect(await area({ host: 'app.localhost:3000', 'x-forwarded-host': 'theimpactos.in' })).toBe('app');
  });
  it('uses the visited address when the host calls us at its own internal address (AWS Amplify)', async () => {
    const internal = 'abc.lambda-url.ap-south-1.on.aws';
    expect(await area({ host: internal, 'x-forwarded-host': 'app.localhost:3000' })).toBe('app');
    expect(await area({ host: internal, 'x-forwarded-host': 'impactos.amplify.app' })).toBe('site');
    expect(await area({ host: internal })).toBe('site');
  });
  it('keeps the console closed at the internal address', async () => {
    const request = new NextRequest('http://localhost:3000/', {
      headers: { host: 'abc.lambda-url.ap-south-1.on.aws', 'x-forwarded-host': 'console.localhost:3000' },
    });
    expect((await proxy(request)).status).toBe(404);
  });
});
