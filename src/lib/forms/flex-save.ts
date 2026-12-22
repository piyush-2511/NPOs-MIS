import 'server-only';
import { check } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import type { Json } from '@/lib/supabase/database.types';
import type { FlexField, FlexValue } from './flex-values';

type PgError = { code?: string; details?: string | null; message?: string; hint?: string | null };

/** A value the database refused is shown under its field. Other problems become a message at the bottom. */
export function flexCheck(res: { error: PgError | null }, keys: string[]) {
  const e = res.error;
  if (e?.code === '22023' && e.details && keys.includes(e.details)) throw new ActionError('invalid', undefined, { [e.details]: 'invalid' });
  check(res);
}

/** The saved values of these fields, under their field keys, so a hidden choice stays valid. */
export function savedValues(fields: FlexField[], row: Record<string, unknown> | null, data: Record<string, unknown>) {
  const out: Record<string, unknown> = { ...data };
  if (row) for (const f of fields) if (f.core) out[f.key] = row[f.core];
  return out;
}

/** Keeps the saved answers of fields the form did not show (hidden, or for another type). */
export function mergeFlex(shown: FlexField[], old: Record<string, unknown>, data: Record<string, FlexValue>): { [key: string]: Json } {
  const keys = new Set(shown.filter((f) => !f.core).map((f) => f.key));
  const kept = Object.fromEntries(Object.entries(old).filter(([k]) => !keys.has(k)));
  return { ...kept, ...data } as { [key: string]: Json };
}
