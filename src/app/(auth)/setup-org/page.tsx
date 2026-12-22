import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { publicEnv } from '@/config/env';
import { Button } from '@/components/ui/button';
import { serverEnv } from '@/config/env';
import { signOutAction } from '@/features/auth/actions';
import { requireUser } from '@/lib/auth/user';
import { isSyntheticEmail } from '@/lib/auth/username';
import { listMyOrgs, switchedOffFrom } from '@/lib/org/active-org';
import { SetupOrgForm } from '@/features/auth/components/SetupOrgForm';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('auth.setupOrg'))('title') };
}

export default async function SetupOrgPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const user = await requireUser('/setup-org');
  const sp = await searchParams;
  if ((await listMyOrgs()).length && sp.new !== '1') redirect('/');
  const t = await getTranslations('auth');
  // A username account belongs to one NGO and cannot start another.
  const usernameOnly = isSyntheticEmail(user.email, serverEnv().SYNTHETIC_EMAIL_DOMAIN);
  const off = sp.new === '1' && !usernameOnly ? [] : await switchedOffFrom(user.id);
  if (off.length || usernameOnly) {
    return (
      <>
        <h1 className="text-2xl font-bold">{t('switchedOff.title')}</h1>
        <p>{off.length ? t('switchedOff.text', { org: off.join(', ') }) : t('switchedOff.closed')}</p>
        <form action={signOutAction}>
          <Button type="submit" className="w-full">{t('switchedOff.signOut')}</Button>
        </form>
        {!usernameOnly && <Link href="/setup-org?new=1" className="text-sm">{t('switchedOff.another')}</Link>}
      </>
    );
  }
  return (
    <>
      <div>
        <p className="text-sm text-muted-foreground">{t('setupOrg.step')}</p>
        <h1 className="text-2xl font-bold">{t('setupOrg.title')}</h1>
        <p className="text-sm text-muted-foreground">{t('setupOrg.intro')}</p>
      </div>
      <SetupOrgForm rootDomain={publicEnv.NEXT_PUBLIC_ROOT_DOMAIN} />
    </>
  );
}
