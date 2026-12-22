'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { logAuthEvent, recordSignIn, requestMeta } from '@/lib/auth/events';
import { limit } from '@/lib/auth/ratelimit';
import { codePath } from '@/lib/auth/two-step';
import { safeNext } from '@/lib/auth/user';
import { supabaseServer } from '@/lib/legacy/supabase';
import { fieldErrors, signInSchema, type ActionState } from './schema';

const str = (fd: FormData, k: string) => (fd.get(k) ?? '').toString();

/** ImpactOS staff sign-in on the console host. Non-staff get the same error as a wrong password. */
export async function consoleSignInAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = signInSchema.safeParse({ email: str(fd, 'email'), password: str(fd, 'password') });
  const values = { email: str(fd, 'email') };
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  const { ip } = await requestMeta();
  const rl = await limit('login', `console|${parsed.data.email}|${ip ?? ''}`);
  if (!rl.ok) return { error: 'rateLimited', values };
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error || !data.user) return { error: 'invalidCredentials', values };
  const { data: staff } = await supabase.from('platform_staff').select('active').eq('user_id', data.user.id).maybeSingle();
  if (!staff?.active) {
    await supabase.auth.signOut({ scope: 'local' });
    await logAuthEvent('failed', { userId: data.user.id });
    return { error: 'invalidCredentials', values };
  }
  await recordSignIn(data.user);
  const store = await cookies();
  const now = String(Date.now());
  const opts = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' as const, path: '/' };
  store.set('ios_console_start', now, opts);
  store.set('ios_console_seen', now, opts);
  const next = safeNext(str(fd, 'next'), '/console');
  redirect(codePath(next));
}

