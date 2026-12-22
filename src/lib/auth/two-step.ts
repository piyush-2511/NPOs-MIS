import 'server-only';
import { redirect } from 'next/navigation';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { listMyOrgs } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/supabase/server';

/**
 * Two-step sign-in: the password, then a code sent to the person's email. Entering a code gives a new Supabase session
 * that is marked as opened with an emailed code ("otp"), and the mark stays when the session refreshes. The sign-up code
 * and the password-reset link leave the same mark, so nobody is asked twice in a row.
 */
export async function hasEmailCode(): Promise<boolean> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.getClaims();
  if (isAuthRetryableFetchError(error)) throw error;
  const methods = (data?.claims.amr ?? []) as (string | { method: string })[];
  return methods.some((m) => (typeof m === 'string' ? m : m.method) === 'otp');
}

export const codePath = (next: string, sent = false) => `/mfa?next=${encodeURIComponent(next)}${sent ? '&sent=1' : ''}`;

/** Sends the person to enter an emailed code if this session has none, then back to `next`. */
export async function requireEmailCode(next: string): Promise<void> {
  if (!(await hasEmailCode())) redirect(codePath(next));
}

/** Full-access admins must use two-step sign-in. */
export function roleNeedsCode(role: { fullAccess: boolean } | null | undefined): boolean {
  return !!role?.fullAccess;
}

/** True when the signed-in person is a full-access admin of any NGO and has not entered an emailed code yet. */
export async function codeMissing(): Promise<boolean> {
  return (await listMyOrgs()).some((m) => roleNeedsCode(m.role)) && !(await hasEmailCode());
}

/** For pages that change the password, so a stolen password alone cannot be used to change it. */
export async function requireCodeIfAdmin(next: string): Promise<void> {
  if (await codeMissing()) redirect(codePath(next));
}
