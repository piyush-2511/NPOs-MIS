import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { signOutAction } from '@/features/auth/actions';
import { VerifyCodeForm } from '@/features/auth/components/VerifyCodeForm';
import { serverEnv } from '@/config/env';
import { hasEmailCode } from '@/lib/auth/two-step';
import { requireUser, safeNext } from '@/lib/auth/user';
import { isSyntheticEmail } from '@/lib/auth/username';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('auth.mfa'))('title') };
}

/** Second step of sign-in: the code we emailed. `sent=1` means a code is already on its way. */
export default async function CodePage({ searchParams }: { searchParams: Promise<{ next?: string; sent?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next, '/');
  const user = await requireUser(`/mfa?next=${encodeURIComponent(next)}`);
  if (await hasEmailCode()) redirect(next);
  const t = await getTranslations('auth');
  const email = user.email ?? '';
  const noInbox = !email || isSyntheticEmail(email, serverEnv().SYNTHETIC_EMAIL_DOMAIN);
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">{t('mfa.title')}</h1>
        {!noInbox && <p className="text-sm text-muted-foreground">{t('mfa.intro', { email })}</p>}
      </div>
      {noInbox ? <p role="alert" className="rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn-fg">{t('mfa.noEmail')}</p> : <VerifyCodeForm mode="signIn" email={email} next={next} sent={sp.sent === '1'} />}
      <form action={signOutAction}>
        <Button type="submit" variant="ghost" className="w-full">{t('mfa.otherAccount')}</Button>
      </form>
    </>
  );
}
