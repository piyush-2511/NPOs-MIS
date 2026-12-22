import 'server-only';
import { publicEnv } from '@/config/env';
import { sendEmail } from '@/lib/email/send';
import { VerifyCodeEmail, verifyCodeSubject } from '@/lib/email/templates/VerifyCode';
import { supabaseAdmin } from '@/lib/supabase/admin';

/**
 * Sign-up codes, sign-in codes and password-reset links. Supabase makes the code; we email it through Resend with our own bilingual
 * template, so Supabase's own (very limited) email sender is never used.
 */
type Locale = 'en' | 'hi';
type SignUp = { email: string; password: string; fullName: string; locale: Locale };
export type CodeResult = 'sent' | 'taken' | 'weakPassword' | 'notSent' | { error: unknown };

const localeOf = (meta: Record<string, unknown> | undefined): Locale => (meta?.locale === 'hi' ? 'hi' : 'en');

/** For password resets, and to look a person up by email: it never creates an account. */
const recoveryCode = (email: string) => supabaseAdmin().auth.admin.generateLink({ type: 'recovery', email });

/**
 * The code that confirms a new address. Never use a recovery code for this: when one confirms an address for the first
 * time, Supabase removes the password, and the person could not sign in again. The password given here is ignored
 * because the login already exists.
 */
const signUpCode = (email: string) =>
  supabaseAdmin().auth.admin.generateLink({ type: 'signup', email, password: crypto.randomUUID() });

async function mailCode(email: string, code: string, locale: Locale, purpose: 'signup' | 'magiclink' = 'signup'): Promise<CodeResult> {
  const res = await sendEmail({
    to: email, subject: verifyCodeSubject(locale, purpose),
    react: VerifyCodeEmail({ locale, purpose, code }), tags: { kind: `auth_${purpose}` },
  });
  return res.sent || res.reason === 'no-provider' ? 'sent' : 'notSent';
}

/**
 * Creates the login (unconfirmed) and emails a code. If someone started signing up with this address but never
 * confirmed it, the newest password wins and older codes stop working, so only the inbox owner can finish.
 */
export async function startSignUp({ email, password, fullName, locale }: SignUp): Promise<CodeResult> {
  const { admin } = supabaseAdmin().auth;
  const user_metadata = { full_name: fullName, locale };
  const weak = (code?: string) => code === 'weak_password';
  const { error } = await admin.createUser({ email, password, email_confirm: false, user_metadata });
  if (error) {
    if (weak(error.code)) return 'weakPassword';
    if (error.code !== 'email_exists') return { error };
    const { data, error: findError } = await recoveryCode(email);
    if (findError || !data.user) return { error: findError };
    if (data.user.email_confirmed_at) return 'taken';
    const { error: updateError } = await admin.updateUserById(data.user.id, { password, user_metadata });
    if (updateError) return weak(updateError.code) ? 'weakPassword' : { error: updateError };
  }
  // After the password: changing a password cancels earlier codes.
  const { data, error: codeError } = await signUpCode(email);
  if (codeError || !data.properties) return { error: codeError };
  return mailCode(email, data.properties.email_otp, locale);
}

/** A new sign-up code. Says 'sent' for unknown and already confirmed addresses too, so it reveals nothing. */
export async function resendSignUpCode(email: string): Promise<CodeResult> {
  const { data, error } = await recoveryCode(email);
  if (error) return error.code === 'user_not_found' ? 'sent' : { error };
  if (!data.user || data.user.email_confirmed_at) return 'sent';
  const { data: link, error: codeError } = await signUpCode(email);
  if (codeError || !link.properties) return { error: codeError };
  return mailCode(email, link.properties.email_otp, localeOf(data.user.user_metadata));
}

/** The second step of sign-in: emails a code to someone who has already given their password. Older codes stop working. */
export async function sendSignInCode(email: string, locale: Locale): Promise<boolean> {
  const { data, error } = await supabaseAdmin().auth.admin.generateLink({ type: 'magiclink', email });
  if (error || !data.properties) {
    console.error('[auth] sign-in code failed', error?.status, error?.code);
    return false;
  }
  return (await mailCode(email, data.properties.email_otp, locale, 'magiclink')) === 'sent';
}

/** Emails a password-reset link. Silent when the address has no account. */
export async function sendPasswordReset(email: string): Promise<void> {
  const { data, error } = await recoveryCode(email);
  if (error || !data.properties) {
    if (error && error.code !== 'user_not_found') console.error('[auth] password reset failed', error.status, error.code);
    return;
  }
  const locale = localeOf(data.user?.user_metadata);
  const query = new URLSearchParams({ token_hash: data.properties.hashed_token, next: '/reset-password' });
  await sendEmail({
    to: email, subject: verifyCodeSubject(locale, 'recovery'),
    react: VerifyCodeEmail({ locale, purpose: 'recovery', link: `${publicEnv.NEXT_PUBLIC_APP_URL}/api/auth/callback?${query}` }),
    tags: { kind: 'auth_recovery' },
  });
}
