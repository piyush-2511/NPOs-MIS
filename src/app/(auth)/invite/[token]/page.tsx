import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { getCurrentUser } from '@/lib/auth/user';
import { findInvitation, inviteProblem } from '@/lib/auth/find-invitation';
import { InviteAccept } from '@/features/auth/components/InviteAccept';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('auth.invite'))('title'), robots: { index: false } };
}

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await getTranslations('auth');
  const invite = await findInvitation(token);
  if (!invite || invite.state !== 'open') {
    return (
      <>
        <h1 className="text-2xl font-bold">{t('invite.title')}</h1>
        <p role="alert" className="rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn-fg">{t(`errors.${inviteProblem(invite)}`)}</p>
        <Link href="/login" className="text-sm">{t('actions.backToSignIn')}</Link>
      </>
    );
  }
  const user = await getCurrentUser();
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">{t('invite.heading', { org: invite.organizationName })}</h1>
        <p className="text-sm text-muted-foreground">{t('invite.intro', { email: invite.email })}</p>
      </div>
      <InviteAccept token={token} org={invite.organizationName} email={invite.email} signedInAs={user?.email ?? null} />
    </>
  );
}
