import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { DonationForm } from '@/features/donations/components/DonationForm';
import { donationChoices, getDonation } from '@/features/donations/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('fund.donation'))('edit') };
}

export default async function EditDonationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/fundraising/donations/${id}/edit`);
  const me = await requirePermission('fundraising.donation.add');
  const [donation, choices, t, tc] = await Promise.all([getDonation(me.organization.id, id), donationChoices(me.organization.id, await getLocale()), getTranslations('fund.donation'), getTranslations('admin')]);
  if (!donation) notFound();
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/fundraising/donations' }]} title={t('edit')} />
      <DonationForm donation={donation} choices={choices} today={todayIST()} />
    </>
  );
}
