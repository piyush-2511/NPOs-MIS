import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { ServiceForm } from '@/features/service-work/components/ServiceForm';
import { getSchedule, serviceChoices, whoIs } from '@/features/service-work/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.svc'))('availService') };
}

const UUID = /^[0-9a-f-]{36}$/i;

/** Records a service given: from a scheduled one (`?schedule=`), or straight away for a beneficiary or batch. */
export default async function NewDeliveryPage({ searchParams }: { searchParams: Promise<{ schedule?: string; beneficiary?: string; batch?: string }> }) {
  await requireUser('/program/services/availed/new');
  const me = await requirePermission('program.service.add');
  const sp = await searchParams;
  const org = me.organization.id;
  const schedule = sp.schedule && UUID.test(sp.schedule) ? await getSchedule(org, sp.schedule) : undefined;
  if (sp.schedule && (!schedule || schedule.status !== 'scheduled')) notFound();
  const kind = schedule ? (schedule.batch_id ? 'batch' : 'beneficiary') : sp.batch ? 'batch' : 'beneficiary';
  const id = schedule ? (schedule.batch_id ?? schedule.beneficiary_id!) : (sp.batch ?? sp.beneficiary);
  const [choices, fixed, t, tc] = await Promise.all([
    serviceChoices(me, await getLocale()), id && UUID.test(id) ? whoIs(org, kind, id) : null, getTranslations('work.svc'), getTranslations('admin'),
  ]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('availedTitle'), href: '/program/services/availed' }]} title={t('availService')} />
      <ServiceForm mode="deliver" choices={choices} fixed={fixed} schedule={schedule ?? undefined} today={todayIST()} back="/program/services/availed" />
    </>
  );
}
