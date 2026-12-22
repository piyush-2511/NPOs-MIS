import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { DonationForm } from '@/features/donations/components/DonationForm';
import { donationChoices } from '@/features/donations/queries';
import { chosenDonor } from '@/features/donors/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('fund.donation'))('add') };
}

export default async function NewDonationPage({ searchParams }: { searchParams: Promise<{ donor?: string }> }) {
  await requireUser('/fundraising/donations/new');
  const me = await requirePermission('fundraising.donation.add');
  const { donor } = await searchParams;
  const [choices, chosen, t, tc] = await Promise.all([donationChoices(me.organization.id, await getLocale()), chosenDonor(me.organization.id, donor), getTranslations('fund.donation'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/fundraising/donations' }]} title={t('add')} />
      <DonationForm donor={chosen} choices={choices} today={todayIST()} />
    </>
  );
}
