import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requirePermission } from '@/lib/authz/can';
import { requireUser } from '@/lib/auth/user';
import { todayIST } from '@/lib/dates';
import { followUpsDue } from '@/features/case-notes/queries';
import { FollowUpsList } from '@/features/case-notes/components/FollowUpsList';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('program'))('followUps.title') };
}

export default async function FollowUpsPage() {
  await requireUser('/program/follow-ups');
  const active = await requirePermission('program.beneficiary.view');
  const today = todayIST();
  const week = new Date(Date.parse(`${today}T00:00:00Z`) + 7 * 86400000).toISOString().slice(0, 10);
  const [items, t] = await Promise.all([followUpsDue(active.organization.id, week), getTranslations('program')]);
  return (
    <>
      <div>
        <p className="text-[13px] text-muted-foreground">{t('crumb')}</p>
        <h1 className="text-2xl font-bold">{t('followUps.title')}</h1>
        <p className="text-muted-foreground">{t('followUps.intro')}</p>
      </div>
      <FollowUpsList items={items} today={today} />
    </>
  );
}
