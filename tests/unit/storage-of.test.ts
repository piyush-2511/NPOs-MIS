import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const { storageOf } = await import('@/lib/storage');

const key = `test-org/bill/2026/12/${crypto.randomUUID()}/old.jpg`;
const path = resolve(process.cwd(), '.data', 'files', key);
afterAll(() => rm(resolve(process.cwd(), '.data', 'files', 'test-org'), { recursive: true, force: true }));

describe('where a file is kept', () => {
  it('uses the computer while Cloudflare is not set up', async () => {
    vi.stubEnv('R2_BUCKET', '');
    expect((await storageOf(key)).kind).not.toBe('r2');
  });
  it('opens files saved before the switch from the computer, and new ones from Cloudflare', async () => {
    for (const k of ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET']) vi.stubEnv(k, 'x');
    expect((await storageOf(key)).kind).toBe('r2');
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, 'bill');
    expect((await storageOf(key)).kind).not.toBe('r2');
  });
});
