'use server';

import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getLocale } from 'next-intl/server';
import { serverEnv } from '@/config/env';
import { LOCALE_COOKIE } from '@/lib/i18n/config';
import { supabaseServer } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getCurrentUser, getProfile, safeNext } from '@/lib/auth/user';
import { codeMissing, codePath } from '@/lib/auth/two-step';
import { isSyntheticEmail } from '@/lib/auth/username';
import { isDisposableEmail } from '@/lib/auth/disposable-domains';
import { findInvitation, inviteProblem } from '@/lib/auth/find-invitation';
import { resendSignUpCode, sendPasswordReset, sendSignInCode, startSignUp } from '@/lib/auth/codes';
import { limit } from '@/lib/auth/ratelimit';
import { authServiceError } from '@/lib/auth/service-error';
import { verifyTurnstile } from '@/lib/auth/turnstile';
import { logAuthEvent, recordSignIn, requestMeta } from '@/lib/auth/events';
import { setActiveOrg, listMyOrgs } from '@/lib/org/active-org';
import { sendEmail } from '@/lib/email/send';
import { PasswordChangedEmail, passwordChangedSubject } from '@/lib/email/templates/PasswordChanged';
import {
  codeOnlySchema, emailOnlySchema, fieldErrors, inviteSignUpSchema, newPasswordSchema, setupOrgSchema, signInSchema, signUpSchema, verifySchema,
  type ActionState,
} from './schema';

const str = (fd: FormData, k: string) => (fd.get(k) ?? '').toString();

/**
 * Where to go after a successful sign-in: forced password change → organisation setup → emailed code → requested page.
 * Used by server actions, the OAuth callback and the username-login route.
 */
export async function postSignInPath(next?: string | null): Promise<string> {
  const target = safeNext(next, '/');
  const profile = await getProfile();
  // On a new device, start in the person's own language. A choice already made on this device stays.
  const jar = await cookies();
  if (profile?.locale && !jar.has(LOCALE_COOKIE)) jar.set(LOCALE_COOKIE, profile.locale, { path: '/', maxAge: 31536000, sameSite: 'lax' });
  if (profile?.must_change_password) return `/change-password?next=${encodeURIComponent(target)}`;
  const orgs = await listMyOrgs();
  if (!orgs.length) return '/setup-org';
  // If the code could not be sent, the page opens with a button to try again.
  if (await codeMissing()) return codePath(target, !(await emailSignInCode()));
  return target;
}

/** Emails the signed-in person a code for the second step. Returns an error key, or undefined when it was sent. */
async function emailSignInCode(): Promise<string | undefined> {
  const email = (await getCurrentUser())?.email;
  if (!email || isSyntheticEmail(email, serverEnv().SYNTHETIC_EMAIL_DOMAIN)) return 'codeNotSent';
  if (!(await limit('signInCode', email)).ok) return 'rateLimited';
  return (await sendSignInCode(email, (await getLocale()) === 'hi' ? 'hi' : 'en')) ? undefined : 'codeNotSent';
}

export async function sendSignInCodeAction(): Promise<ActionState> {
  if (!(await getCurrentUser())) redirect('/login');
  const error = await emailSignInCode();
  return error ? { error } : { ok: true, info: 'codeResent' };
}

/** Second step of sign-in. The address always comes from the session, never from the form. */
export async function verifySignInCodeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user?.email) redirect('/login');
  const parsed = codeOnlySchema.safeParse({ code: str(fd, 'code') });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  if (!(await limit('verifyCode', user.email)).ok) return { error: 'rateLimited' };
  const supabase = await supabaseServer();
  const { data: before } = await supabase.auth.getSession();
  const { data, error } = await supabase.auth.verifyOtp({ email: user.email, token: parsed.data.code, type: 'email' });
  const service = authServiceError(error);
  if (service) return { error: service };
  if (error || !data.user) return { fieldErrors: { code: 'codeWrong' } };
  // The code opened a new session, so close the one that had only the password.
  if (before.session) await supabaseAdmin().auth.admin.signOut(before.session.access_token, 'local');
  redirect(safeNext(str(fd, 'next'), '/'));
}

export async function signUpAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = signUpSchema.safeParse({
    fullName: str(fd, 'fullName'), email: str(fd, 'email'), password: str(fd, 'password'), locale: str(fd, 'locale') || 'en',
    turnstileToken: str(fd, 'cf-turnstile-response') || undefined,
  });
  const values = { fullName: str(fd, 'fullName'), email: str(fd, 'email') };
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  const { ip } = await requestMeta();
  const rl = await limit('signup', `${ip ?? 'unknown'}`);
  if (!rl.ok) return { error: 'rateLimited', values };
  if (isDisposableEmail(parsed.data.email)) return { fieldErrors: { email: 'emailDisposable' }, values };
  if (!(await verifyTurnstile(parsed.data.turnstileToken, ip))) return { error: 'captchaFailed', values };

  if (!(await limit('resendCode', parsed.data.email)).ok) return { error: 'rateLimited', values };
  const result = await startSignUp(parsed.data);
  if (result === 'weakPassword') return { fieldErrors: { password: 'passwordWeak' }, values };
  if (result === 'taken') return { error: 'emailTaken', values };
  if (result === 'notSent') return { error: 'codeNotSent', values };
  if (result !== 'sent') {
    console.error('[auth] sign-up failed', result.error);
    return { error: authServiceError(result.error) ?? 'generic', values };
  }
  (await cookies()).set(LOCALE_COOKIE, parsed.data.locale, { path: '/', maxAge: 31536000, sameSite: 'lax' });
  redirect(`/verify?email=${encodeURIComponent(parsed.data.email)}`);
}

export async function verifyCodeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = verifySchema.safeParse({ email: str(fd, 'email'), code: str(fd, 'code') });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  if (!(await limit('verifyCode', parsed.data.email)).ok) return { error: 'rateLimited' };
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.verifyOtp({ email: parsed.data.email, token: parsed.data.code, type: 'email' });
  const service = authServiceError(error);
  if (service) return { error: service };
  if (error || !data.user) return { fieldErrors: { code: 'codeWrong' } };
  await recordSignIn(data.user);
  redirect(await postSignInPath(str(fd, 'next')));
}

export async function resendCodeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = emailOnlySchema.safeParse({ email: str(fd, 'email') });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const rl = await limit('resendCode', parsed.data.email);
  if (!rl.ok) return { error: 'rateLimited' };
  const result = await resendSignUpCode(parsed.data.email);
  if (result === 'notSent') return { error: 'codeNotSent' };
  if (result !== 'sent') return { error: (typeof result === 'object' && authServiceError(result.error)) || 'generic' };
  return { ok: true, info: 'codeResent' };
}

export async function signInAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = signInSchema.safeParse({ email: str(fd, 'email'), password: str(fd, 'password'), next: str(fd, 'next') });
  const values = { email: str(fd, 'email') };
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  const { ip } = await requestMeta();
  const rl = await limit('login', `${parsed.data.email}|${ip ?? ''}`);
  if (!rl.ok) return { error: 'rateLimited', values };
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error || !data.user) {
    if (/not confirmed/i.test(error?.message ?? '')) redirect(`/verify?email=${encodeURIComponent(parsed.data.email)}`);
    const service = authServiceError(error);
    if (service) return { error: service, values };
    await logAuthEvent('failed');
    return { error: 'invalidCredentials', values };
  }
  await recordSignIn(data.user);
  redirect(await postSignInPath(parsed.data.next));
}

export async function setupOrgAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/setup-org');
  if (isSyntheticEmail(user.email, serverEnv().SYNTHETIC_EMAIL_DOMAIN)) redirect('/setup-org');
  const raw = {
    name: str(fd, 'name'), shortName: str(fd, 'shortName'), slug: str(fd, 'slug'), state: str(fd, 'state'), district: str(fd, 'district'),
    pan: str(fd, 'pan'), locale: str(fd, 'locale') || 'en',
  };
  const values = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, String(v)]));
  const parsed = setupOrgSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  const supabase = await supabaseServer();
  const d = parsed.data;
  const { data: orgId, error } = await supabase.rpc('create_organization', {
    p_name: d.name, p_short_name: d.shortName, p_slug: d.slug,
  });
  if (error || !orgId) {
    if (error?.code === '23505') return { fieldErrors: { slug: 'slugTaken' }, values };
    if (/already created/i.test(error?.message ?? '')) return { error: 'orgLimit', values };
    if (/confirm your email/i.test(error?.message ?? '')) return { error: 'emailNotVerified', values };
    console.error('[auth] create organisation failed', error?.code, error?.message);
    return { error: 'generic', values };
  }
  const [details, profile] = await Promise.all([
    supabase.from('organization_details').update({ state: d.state, district: d.district || null, pan: d.pan || null, email: user.email ?? null }).eq('organization_id', orgId),
    supabase.from('profiles').update({ locale: d.locale }).eq('id', user.id),
  ]);
  // The NGO exists by now, and these can be filled in later from Admin, so a failure here does not stop the person.
  if (details.error || profile.error) console.error('[auth] organisation details not saved', details.error?.code, profile.error?.code);
  await setActiveOrg(orgId);
  redirect(await postSignInPath('/'));
}

export async function forgotPasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = emailOnlySchema.safeParse({ email: str(fd, 'email') });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const rl = await limit('passwordReset', parsed.data.email);
  if (rl.ok) {
    await sendPasswordReset(parsed.data.email);
  }
  // Same answer whether or not the account exists (no account enumeration).
  return { ok: true, info: 'resetSent' };
}

async function finishPasswordChange(fd: FormData, page: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  if (await codeMissing()) redirect(codePath(page));
  const parsed = newPasswordSchema.safeParse({ password: str(fd, 'password'), confirm: str(fd, 'confirm') });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return /weak|pwned|leaked/i.test(error.message) ? { fieldErrors: { password: 'passwordWeak' } } : /same/i.test(error.message) ? { fieldErrors: { password: 'passwordSame' } } : { error: 'generic' };
  await supabaseAdmin().from('profiles').update({ must_change_password: false }).eq('id', user.id);
  await supabase.auth.signOut({ scope: 'others' });
  await logAuthEvent('password_changed', { userId: user.id });
  if (user.email) {
    const locale = (await getLocale()) === 'hi' ? 'hi' : 'en';
    await sendEmail({ to: user.email, subject: passwordChangedSubject(locale), react: PasswordChangedEmail({ locale }), tags: { kind: 'password_changed' } });
  }
  return { ok: true };
}

export async function changePasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const res = await finishPasswordChange(fd, '/change-password');
  if (!res.ok) return res;
  redirect(await postSignInPath(str(fd, 'next')));
}

export async function resetPasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const res = await finishPasswordChange(fd, '/reset-password');
  if (!res.ok) return res;
  redirect(await postSignInPath('/'));
}

export async function acceptInviteAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  const token = str(fd, 'token');
  if (!user) redirect(`/login?next=${encodeURIComponent(`/invite/${token}`)}`);
  const supabase = await supabaseServer();
  const { data: orgId, error } = await supabase.rpc('accept_invitation', { p_token: token });
  if (error || !orgId) return { error: error?.code === '42501' ? 'inviteWrongEmail' : inviteProblem(await findInvitation(token)) };
  await logAuthEvent('joined', { userId: user.id, orgId });
  await setActiveOrg(orgId);
  redirect(await postSignInPath('/'));
}

/** New person accepting an invitation: the emailed token proves the inbox, so the account is created verified. */
export async function inviteSignUpAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = inviteSignUpSchema.safeParse({ token: str(fd, 'token'), fullName: str(fd, 'fullName'), password: str(fd, 'password') });
  const values = { fullName: str(fd, 'fullName') };
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  const admin = supabaseAdmin();
  const inv = await findInvitation(parsed.data.token);
  if (inv?.state !== 'open') return { error: inviteProblem(inv), values };
  const { error: createErr } = await admin.auth.admin.createUser({
    email: inv.email, password: parsed.data.password, email_confirm: true, user_metadata: { full_name: parsed.data.fullName, locale: (await getLocale()) === 'hi' ? 'hi' : 'en' },
  });
  if (createErr) {
    if (/already/i.test(createErr.message)) return { error: 'inviteHasAccount', values };
    if (/weak|pwned/i.test(createErr.message)) return { fieldErrors: { password: 'passwordWeak' }, values };
    return { error: authServiceError(createErr) ?? 'generic', values };
  }
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({ email: inv.email, password: parsed.data.password });
  if (error || !data.user) return { error: 'generic' };
  const { data: orgId, error: accErr } = await supabase.rpc('accept_invitation', { p_token: parsed.data.token });
  if (accErr || !orgId) return { error: inviteProblem(await findInvitation(parsed.data.token)) };
  await logAuthEvent('joined', { userId: data.user.id, orgId });
  await recordSignIn(data.user);
  await setActiveOrg(orgId);
  redirect(await postSignInPath('/'));
}

export async function signOutAction(fd: FormData): Promise<void> {
  const scope = str(fd, 'scope') === 'global' ? 'global' : 'local';
  const user = await getCurrentUser();
  const supabase = await supabaseServer();
  await supabase.auth.signOut({ scope });
  if (user) await logAuthEvent('signed_out', { userId: user.id });
  redirect('/login');
}
