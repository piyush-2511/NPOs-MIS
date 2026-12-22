import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { PayForm } from '@/features/claims/components/PayForm';
import { billsToPay } from '@/features/claims/queries';
import { paymentSources } from '@/features/finance-setup/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { activeOptions } from '@/lib/forms/options';
import { todayInIndia } from '@/lib/i18n/format';
import { colleagues } from '@/lib/org/colleagues';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.claims'))('pay') };
}

export default async function PayPage({ params }: { params: Promise<{ person: string }> }) {
  const { person } = await params;
  await requireUser(`/finance/claims/pay/${person}`);
  const { organization } = await requirePermission('finance.claim.pay');
  const [bills, sources, people, t, tf, tc] = await Promise.all([
    billsToPay(organization.id, person), paymentSources(organization.id), colleagues(organization.id), getTranslations('finance.claims'), getTranslations('finance'), getTranslations('admin'),
  ]);
  if (!bills.length) redirect('/finance/claims');
  const name = people.find((p) => p.memberId === person)?.name ?? '—';
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: tf('crumb') }, { label: t('title'), href: '/finance/claims' }]} title={t('payTitle', { name })} />
      <PayForm name={name} bills={bills} today={todayInIndia()} sources={activeOptions(sources, (s) => s.label)} />
    </>
  );
}
