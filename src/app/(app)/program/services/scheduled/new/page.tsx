import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { ServiceForm } from '@/features/service-work/components/ServiceForm';
import { serviceChoices, whoIs } from '@/features/service-work/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.svc'))('scheduleService') };
}

const UUID = /^[0-9a-f-]{36}$/i;

/** Opened from the list, from a beneficiary (`?beneficiary=`) or from a batch (`?batch=`). */
export default async function NewSchedulePage({ searchParams }: { searchParams: Promise<{ beneficiary?: string; batch?: string }> }) {
  await requireUser('/program/services/scheduled/new');
  const me = await requirePermission('program.service.add');
  const sp = await searchParams;
  const kind = sp.batch ? 'batch' : 'beneficiary';
  const id = sp.batch ?? sp.beneficiary;
  const [choices, fixed, t, tc] = await Promise.all([
    serviceChoices(me, await getLocale()), id && UUID.test(id) ? whoIs(me.organization.id, kind, id) : null, getTranslations('work.svc'), getTranslations('admin'),
  ]);
  const back = fixed?.kind === 'beneficiary' ? `/program/beneficiaries/${fixed.id}?tab=services` : fixed?.kind === 'batch' ? `/program/batches/${fixed.id}` : '/program/services/scheduled';
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('scheduledTitle'), href: '/program/services/scheduled' }]} title={t('scheduleService')} />
      <ServiceForm mode="schedule" choices={choices} fixed={fixed} today={todayIST()} back={back} />
    </>
  );
}
