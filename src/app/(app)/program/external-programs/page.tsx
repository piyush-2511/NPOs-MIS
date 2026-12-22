import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requirePermission } from '@/lib/authz/can';
import { requireUser } from '@/lib/auth/user';
import { todayIST } from '@/lib/dates';
import { listExternal, listReferrals } from '@/features/referrals/queries';
import { ExternalProgramsView } from '@/features/referrals/components/ExternalProgramsView';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('program'))('external.title') };
}

export default async function ExternalProgramsPage() {
  await requireUser('/program/external-programs');
  const active = await requirePermission('program.beneficiary.view');
  const orgId = active.organization.id;
  const [externals, referrals, t] = await Promise.all([listExternal(orgId, true), listReferrals(orgId), getTranslations('program')]);
  return (
    <>
      <div>
        <p className="text-[13px] text-muted-foreground">{t('crumb')}</p>
        <h1 className="text-2xl font-bold">{t('external.title')}</h1>
        <p className="text-muted-foreground">{t('external.intro')}</p>
      </div>
      <ExternalProgramsView externals={externals} referrals={referrals} today={todayIST()} />
    </>
  );
}
