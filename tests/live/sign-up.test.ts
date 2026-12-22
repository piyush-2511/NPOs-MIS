import { render } from '@react-email/render';
import { createClient } from '@supabase/supabase-js';
import type { ReactElement } from 'react';
import { afterAll, expect, it, vi } from 'vitest';

const mails = vi.hoisted(() => [] as string[]);
vi.mock('@/lib/email/send', () => ({
  sendEmail: async ({ react }: { react: ReactElement }) => {
    mails.push(await render(react, { plainText: true }));
    return { sent: true };
  },
}));

import { resendSignUpCode, sendPasswordReset, sendSignInCode, startSignUp } from '@/lib/auth/codes';
import { supabaseAdmin } from '@/lib/supabase/admin';

const email = `live-test-${Date.now()}@example.com`;
let userId: string | undefined;
const visitor = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } }).auth;
/** Supabase's own error, when there is one, so a failure says what went wrong. */
const told = async (result: ReturnType<typeof startSignUp>) => {
  const r = await result;
  if (typeof r !== 'object') return r;
  const e = r.error as { name?: string; status?: number; code?: string; message?: string } | null | undefined;
  return `${e?.name} ${e?.status} ${e?.code}: ${e?.message}`;
};
const signUp = (password: string) => told(startSignUp({ email, password, fullName: 'Live Test', locale: 'en' }));
const signIn = async (password: string) => (await visitor().signInWithPassword({ email, password })).error?.code ?? 'ok';

afterAll(async () => {
  if (userId) expect((await supabaseAdmin().auth.admin.deleteUser(userId)).error).toBeNull();
});

it('signs up, confirms with the newest code only, and can sign in afterwards', async () => {
  expect(await signUp('first-password-1')).toBe('sent');
  userId = (await supabaseAdmin().auth.admin.listUsers()).data.users.find((u) => u.email === email)?.id;
  expect(userId).toBeTruthy();
  expect(await signUp('second-password-2')).toBe('sent');
  expect(await told(resendSignUpCode(email))).toBe('sent');
  const [, older, newest] = mails.map((text) => text.match(/^\d{6,10}$/m)?.[0]);
  expect([older, newest].every(Boolean)).toBe(true);

  expect((await visitor().verifyOtp({ email, token: older!, type: 'email' })).error).not.toBeNull();
  const { data, error } = await visitor().verifyOtp({ email, token: newest!, type: 'email' });
  expect(error).toBeNull();
  expect(data.user?.email_confirmed_at).toBeTruthy();

  // The password must survive confirmation, and only the last one chosen works.
  expect(await signIn('second-password-2')).toBe('ok');
  expect(await signIn('first-password-1')).toBe('invalid_credentials');
  expect(await signUp('third-password-3')).toBe('taken');

  const before = mails.length;
  expect(await told(resendSignUpCode(email))).toBe('sent');
  expect(await told(resendSignUpCode(`nobody-${email}`))).toBe('sent');
  await sendPasswordReset(`nobody-${email}`);
  expect(mails).toHaveLength(before);

  await sendPasswordReset(email);
  const token_hash = mails.at(-1)!.match(/token_hash=([\w-]+)/)![1]!;
  const reset = visitor();
  expect((await reset.verifyOtp({ token_hash, type: 'recovery' })).error).toBeNull();
  expect((await reset.updateUser({ password: 'fourth-password-4' })).error).toBeNull();
  expect(await signIn('fourth-password-4')).toBe('ok');

  // Two-step sign-in: the password alone must not carry the mark that two-step.ts looks for; the emailed code must.
  const methods = (session: { access_token: string } | null) =>
    (JSON.parse(Buffer.from(session!.access_token.split('.')[1]!, 'base64url').toString()).amr as { method: string }[]).map((m) => m.method);
  const admin = visitor();
  expect(methods((await admin.signInWithPassword({ email, password: 'fourth-password-4' })).data.session)).toEqual(['password']);
  expect(await sendSignInCode(email, 'en')).toBe(true);
  const token = mails.at(-1)!.match(/^\d{6,10}$/m)![0];
  expect(methods((await admin.verifyOtp({ email, token, type: 'email' })).data.session)).toEqual(['otp']);
  expect((await visitor().verifyOtp({ email, token, type: 'email' })).error).not.toBeNull();
  expect(await signIn('fourth-password-4')).toBe('ok');
});
