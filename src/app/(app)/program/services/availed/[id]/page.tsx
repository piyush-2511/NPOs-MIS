import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { ServiceForm } from '@/features/service-work/components/ServiceForm';
import { getDelivery, serviceChoices } from '@/features/service-work/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.svc'))('availService') };
}

export default async function DeliveryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/program/services/availed/${id}`);
  const me = await requirePermission('program.service.add');
  const [delivery, choices, t, tc] = await Promise.all([
    getDelivery(me.organization.id, id), serviceChoices(me, await getLocale()), getTranslations('work.svc'), getTranslations('admin'),
  ]);
  if (!delivery) notFound();
  const fixed = delivery.beneficiary
    ? { kind: 'beneficiary' as const, id: delivery.beneficiary.id, name: `${delivery.beneficiary.name} (${delivery.beneficiary.file_no})`, branch_id: delivery.branch_id }
    : { kind: 'batch' as const, id: delivery.batch!.id, name: delivery.batch!.name, branch_id: delivery.branch_id };
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('availedTitle'), href: '/program/services/availed' }]} title={t('availService')} />
      <ServiceForm mode="deliver" choices={choices} fixed={fixed} delivery={delivery} today={todayIST()} back="/program/services/availed" />
    </>
  );
}
