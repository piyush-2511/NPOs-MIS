import 'server-only';
import { createHmac } from 'node:crypto';

/** A hash only this server can make, to find an encrypted value again (such as the same PAN) without opening the others. */
export function keyedHash(purpose: string, value: string): string {
  const key = process.env.TOKEN_ENCRYPTION_KEY;
  if (!key) throw new Error('TOKEN_ENCRYPTION_KEY is not set');
  return createHmac('sha256', Buffer.from(key, 'base64')).update(`${purpose}:${value}`).digest('base64url');
}
