import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { ClaimForm } from '@/features/claims/components/ClaimForm';
import { claimChoices, getClaim } from '@/features/claims/queries';
import { requireUser } from '@/lib/auth/user';
import { requireOrgModule } from '@/lib/authz/can';
import { rupees } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { todayInIndia } from '@/lib/i18n/format';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.claims'))('fix') };
}

export default async function FixClaimPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/claims/${id}/edit`);
  const me = await requireOrgModule('finance');
  const locale = (await getLocale()) as Locale;
  const [claim, choices, t, tc] = await Promise.all([getClaim(me, id, locale), claimChoices(me.organization.id, locale), getTranslations('finance.claims'), getTranslations('admin')]);
  if (!claim) notFound();
  if (!claim.can.fix) redirect(`/claims/${id}`);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('mine'), href: '/claims' }, { label: claim.number, href: `/claims/${id}` }]} title={t('fix')} />
      <ClaimForm
        choices={choices} today={todayInIndia()} billAbove={rupees(choices.billAbove, locale)}
        claim={{
          id, number: claim.number, purpose: claim.purpose, program_id: claim.program_id, remarks: claim.remarks,
          bills: claim.bills.map((b) => ({
            key: b.id, category_id: b.category_id, bill_date: b.bill_date, paid_to: b.paid_to, amount: b.amount, file_id: b.file_id, fileName: null,
            travel_from: b.travel_from, travel_to: b.travel_to, travel_mode_id: b.travel_mode_id, distance_km: b.distance_km, note: b.note,
          })),
        }}
      />
    </>
  );
}
