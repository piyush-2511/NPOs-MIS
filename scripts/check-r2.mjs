/**
 * Checks a Cloudflare R2 bucket the way ImpactOS uses it. Prints no keys.
 *
 *   node scripts/check-r2.mjs                                  uses .env, checks http://app.localhost:3000
 *   node scripts/check-r2.mjs --env .env.production --origin https://app.theimpactos.in --origin https://demo.theimpactos.in
 *
 * It writes one small test file, reads it, deletes it, then asks the bucket whether a browser on each address may
 * upload (CORS). Nothing else in the bucket is touched.
 */
import { existsSync } from 'node:fs';
import { DeleteObjectCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const args = process.argv.slice(2);
const option = (name) => args.flatMap((a, i) => (a === name && args[i + 1] ? [args[i + 1]] : []));
const envFile = option('--env')[0] ?? '.env';
const origins = option('--origin').length ? option('--origin') : ['http://app.localhost:3000'];
if (!existsSync(envFile)) throw new Error(`${envFile} not found`);
process.loadEnvFile(envFile);

const { R2_ACCOUNT_ID: account, R2_ACCESS_KEY_ID: keyId, R2_SECRET_ACCESS_KEY: secret, R2_BUCKET: Bucket } = process.env;
let failed = 0;
const say = (ok, what, note = '') => { if (!ok) failed++; console.log(`${ok ? 'ok    ' : 'NOT OK'}  ${what}${note ? `  (${note})` : ''}`); };

say(/^[0-9a-f]{32}$/.test(account ?? ''), 'R2_ACCOUNT_ID looks like an account ID', 'R2 overview page, 32 letters and digits');
say((keyId ?? '').length === 32, 'R2_ACCESS_KEY_ID looks like an access key ID', 'not the token value');
say((secret ?? '').length === 64, 'R2_SECRET_ACCESS_KEY looks like a secret access key');
say(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(Bucket ?? ''), 'R2_BUCKET is a valid bucket name');
if (failed) process.exit(1);

const s3 = new S3Client({ region: 'auto', endpoint: `https://${account}.r2.cloudflarestorage.com`, credentials: { accessKeyId: keyId, secretAccessKey: secret } });
const step = async (what, run, hint) => {
  try { say(true, what, (await run()) ?? ''); return true; } catch (e) { say(false, what, `${e.name}. ${hint}`); return false; }
};
const denied = 'Check the token: Object Read & Write, on this bucket, no IP filter, same account';

const Key = `_connection-test/${Date.now()}.txt`;
if (await step('the bucket can be read', async () => `${(await s3.send(new ListObjectsV2Command({ Bucket, MaxKeys: 1000 }))).KeyCount} files, first 1000 counted`, denied)) {
  await step('a test file can be written', () => s3.send(new PutObjectCommand({ Bucket, Key, Body: 'ImpactOS check', ContentType: 'text/plain' })).then(() => undefined), denied);
  await step('and read back', async () => {
    const text = await (await s3.send(new GetObjectCommand({ Bucket, Key }))).Body.transformToString();
    if (text !== 'ImpactOS check') throw new Error('Different');
  }, denied);
  await step('and deleted', () => s3.send(new DeleteObjectCommand({ Bucket, Key })).then(() => undefined), denied);
}

// What a browser asks before it sends a bill.
const url = await getSignedUrl(s3, new PutObjectCommand({ Bucket, Key: '_connection-test/browser.jpg', ContentType: 'image/jpeg' }), { expiresIn: 60 });
for (const origin of origins) {
  const res = await fetch(url, { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'PUT', 'Access-Control-Request-Headers': 'content-type' } });
  const allowed = res.headers.get('access-control-allow-origin');
  say(res.ok && (allowed === origin || allowed === '*'), `a browser on ${origin} may upload`, res.ok ? '' : 'add this address to the CORS policy');
}

console.log(failed ? `\n${failed} check(s) failed.` : '\nAll checks passed.');
process.exit(failed ? 1 : 0);
