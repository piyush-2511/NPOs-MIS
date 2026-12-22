import 'server-only';
import type { User } from '@supabase/supabase-js';
import type { z } from 'zod';
import { codeMissing } from '@/lib/auth/two-step';
import { getCurrentUser } from '@/lib/auth/user';
import { getPermissions } from '@/lib/authz/can';
import { hasPermission } from '@/lib/authz/permissions';
import { getActiveOrg, type Membership } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/supabase/server';
import { ActionError, fromPgError } from './errors';
import { fail, ok, type ActionResult } from './result';

export type ActionContext = {
  user: User;
  org: Membership;
  orgId: string;
  supabase: Awaited<ReturnType<typeof supabaseServer>>;
  permissions: string[];
};

type PgError = { code?: string; message?: string; hint?: string | null };

/**
 * The only way writes enter the app. Order: signed in → two-step code entered → active NGO → permission → form rules →
 * run as the signed-in person, so the database rules apply too. Database triggers write the history.
 * Returns ActionResult; never throws to the browser and never shows database messages.
 */
export function action<S extends z.ZodType, T>(
  config: { permission?: string; schema: S },
  handler: (input: z.infer<S>, ctx: ActionContext) => Promise<T>,
) {
  return async (raw: unknown): Promise<ActionResult<T>> => {
    try {
      const user = await getCurrentUser();
      if (!user || (await codeMissing())) return fail('unauthenticated');
      const org = await getActiveOrg();
      if (!org) return fail('noOrganisation');
      const orgId = org.organization.id;
      const permissions = await getPermissions(orgId);
      if (config.permission && !hasPermission(permissions, config.permission)) return fail('forbidden');
      const parsed = config.schema.safeParse(raw);
      if (!parsed.success) {
        const fields: Record<string, string> = {};
        for (const i of parsed.error.issues) fields[String(i.path[0] ?? 'form')] ??= i.message;
        return fail('invalid', fields);
      }
      return ok(await handler(parsed.data, { user, org, orgId, supabase: await supabaseServer(), permissions }));
    } catch (e) {
      if (e instanceof ActionError) return fail(e.code, e.fieldErrors);
      const code = fromPgError(e as PgError);
      if (code === 'generic') console.error('[action] unexpected error', e);
      return fail(code);
    }
  };
}

/** Returns the data of a Supabase call, or throws so that action() turns the error into a message. */
export function must<T>(res: { data: T; error: PgError | null }): NonNullable<T> {
  if (res.error) throw res.error;
  if (res.data === null || res.data === undefined) throw new ActionError('notFound');
  return res.data as NonNullable<T>;
}

/** Like must(), for calls that return nothing. */
export function check(res: { error: PgError | null }): void {
  if (res.error) throw res.error;
}

/** Like check(), but a repeated name or code becomes a message under that box. */
export function checkUnique(res: { error: PgError | null }, field: string, message = 'nameTaken'): void {
  if (res.error?.code === '23505') throw new ActionError('invalid', undefined, { [field]: message });
  check(res);
}

/** Like check(), but a choice that our own database rules refused is shown under its box: they put the column in `details`. */
export function checkField(res: { error: (PgError & { details?: string | null }) | null }): void {
  const e = res.error;
  if (e?.code === 'P0001' && e.hint && /^[a-z_]+$/.test(e.details ?? '')) throw new ActionError('invalid', undefined, { [e.details!]: e.hint });
  check(res);
}

/** The database makes the internal `key` of a new row from its name, but the generated types ask for it. */
export const keyIsMade = <T extends object>(row: T) => row as T & { key: string };

/** The database gives the number of a new record (such as a file number), but the generated types ask for it. */
export const numberIsMade = <T extends object>(row: T) => row as T & { file_no: string };
/** The same for records whose number is in the column `number`. */
export const serialIsMade = <T extends object>(row: T) => row as T & { number: string };
