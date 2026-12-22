import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

/** `npm run test:live`: runs against the Supabase project in .env. Each test deletes the accounts it makes. */
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: { 'server-only': fileURLToPath(new URL('./tests/stubs/empty.ts', import.meta.url)) },
  },
  test: { environment: 'node', include: ['tests/live/**/*.test.ts'], env: loadEnv('development', process.cwd(), ''), testTimeout: 40_000 },
});
