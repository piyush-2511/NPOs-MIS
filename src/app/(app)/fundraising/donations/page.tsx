import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { DonationList } from '@/features/donations/components/DonationList';
import { DONATION_FILTERS, DONATION_SORTS, donationChoices, listDonations } from '@/features/donations/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('fund.donation'))('title') };
}

export default async function DonationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/fundraising/donations');
  const me = await requirePermission('fundraising.donation.view');
  const q = parseListQuery(await searchParams, { filters: DONATION_FILTERS, sorts: DONATION_SORTS });
  const [choices, list, add, status, t, tc] = await Promise.all([
    donationChoices(me.organization.id, await getLocale()), listDonations(me, q), can('fundraising.donation.add'), can('fundraising.donation.status'), getTranslations('fund.donation'), getTranslations('admin'),
  ]);
  const options = (l: { id: string; label: string }[]) => l.map((x) => ({ value: x.id, label: x.label }));
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <SearchForm
        fields={[
          { param: 'q', label: t('donorName'), type: 'text' },
          { param: 'f_status_id', label: t('status_id'), type: 'select', options: options(choices.lists.donation_status) },
          { param: 'f_on_from', label: t('from'), type: 'date' }, { param: 'f_on_to', label: t('to'), type: 'date' },
          { param: 'f_method_id', label: t('method_id'), type: 'select', options: options(choices.lists.payment_method), advanced: true },
          { param: 'f_plan_id', label: t('plan_id'), type: 'select', options: options(choices.lists.donation_plan), advanced: true },
          { param: 'f_purpose_id', label: t('purpose_id'), type: 'select', options: options(choices.lists.donation_purpose), advanced: true },
          { param: 'f_category_id', label: t('category_id'), type: 'select', options: options(choices.lists.donation_category), advanced: true },
          { param: 'f_program_id', label: t('program'), type: 'select', options: choices.programs.map((p) => ({ value: p.id, label: p.name })), advanced: true },
          { param: 'f_foreign', label: t('origin'), type: 'select', options: [{ value: '1', label: t('foreign') }, { value: '0', label: t('local') }], advanced: true },
        ]}
      />
      <DonationList {...list} page={q.page} pageSize={q.size} sort={q.sort} choices={choices} today={todayIST()} can={{ add, status }} />
    </>
  );
}
