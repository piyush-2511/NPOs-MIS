import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requirePermission } from '@/lib/authz/can';
import { requireUser } from '@/lib/auth/user';
import { todayIST } from '@/lib/dates';
import { memberOptions, programOptions } from '@/features/programs/queries';
import { listIndicators, listMilestones } from '@/features/indicators/queries';
import { MilestonesBoard } from '@/features/indicators/components/MilestonesBoard';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('program'))('milestones.title') };
}

export default async function MilestonesPage() {
  await requireUser('/program/milestones');
  const active = await requirePermission('program.view');
  const orgId = active.organization.id;
  const today = todayIST();
  const [rows, programs, members, indicators, t] = await Promise.all([listMilestones(orgId), programOptions(orgId, true), memberOptions(orgId), listIndicators(orgId, today), getTranslations('program')]);
  return (
    <>
      <div>
        <p className="text-[13px] text-muted-foreground">{t('crumb')}</p>
        <h1 className="text-2xl font-bold">{t('milestones.title')}</h1>
        <p className="text-muted-foreground">{t('milestones.intro')}</p>
      </div>
      <MilestonesBoard rows={rows} programs={programs.map((p) => ({ id: p.id, name: p.name }))} members={members} indicators={indicators.map((i) => ({ id: i.id, name: `${i.code} · ${i.name}` }))} today={today} />
    </>
  );
}
