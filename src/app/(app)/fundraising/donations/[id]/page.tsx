import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Details } from '@/components/patterns/SidePanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { StatusButton } from '@/features/donations/components/DonationList';
import { ReceiptCard } from '@/features/donations/components/ReceiptCard';
import { donationChoices, donationStory, getDonation } from '@/features/donations/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { rupees } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatNumber } from '@/lib/i18n/format';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('fund.donation'))('donation') };
}

export default async function DonationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/fundraising/donations/${id}`);
  const me = await requirePermission('fundraising.donation.view');
  const locale = (await getLocale()) as Locale;
  const org = me.organization.id;
  const [d, choices, edit, changeStatus, giveReceipt, seeFinance, t, tr, tc] = await Promise.all([
    getDonation(org, id), donationChoices(org, locale), can('fundraising.donation.add'), can('fundraising.donation.status'), can('fundraising.receipt'), can('finance.view'), getTranslations('fund.donation'), getTranslations('fund.receipt'), getTranslations('admin'),
  ]);
  if (!d) notFound();
  const story = await donationStory(org, id, seeFinance);
  const { lists } = choices;
  const label = (k: keyof typeof lists, v: string | null) => lists[k].find((x) => x.id === v)?.label;
  const status = lists.donation_status.find((s) => s.id === d.status_id);
  const received = status?.behaviour === 'received';
  const hasReceipt = story.receipts.some((r) => !r.cancelled_at);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/fundraising/donations' }]} title={t('donation')}>
        {changeStatus && <StatusButton ids={[id]} statuses={lists.donation_status} current={d.status_id} hasReceipt={hasReceipt} today={todayIST()} />}
        {edit && <Button asChild variant="quiet"><Link href={`/fundraising/donations/${id}/edit`} className="no-underline">{tc('edit')}</Link></Button>}
      </PageHead>
      <Card>
        <CardBar>{d.donor?.name} · {rupees(Number(d.amount_inr), locale)}</CardBar>
        <div className="grid gap-x-10 gap-y-2 md:grid-cols-2">
          <Details items={[
            [t('donor'), d.donor && <Link key="d" href={`/fundraising/donors/${d.donor.id}`}>{[d.donor.name, d.donor.file_no].join(', ')}</Link>], [t('status_id'), <Badge key="s" tone={received ? 'ok' : status?.behaviour === 'waiting' ? 'warn' : 'bad'}>{status?.label}</Badge>],
            [t('date'), formatDate(d.donated_on, locale)], [t('given'), d.currency === 'INR' ? null : `${d.currency} ${formatNumber(Number(d.amount), locale)} × ${Number(d.exchange_rate)}`], [t('method_id'), label('payment_method', d.method_id)],
            [t('reference'), d.reference], [t('instrumentDate'), d.instrument_date && formatDate(d.instrument_date, locale)], [t('bank'), d.bank_details], [t('account'), choices.accounts.find((a) => a.id === d.account_id)?.name],
          ]} />
          <Details items={[
            [t('category_id'), label('donation_category', d.category_id)], [t('plan_id'), label('donation_plan', d.plan_id)], [t('purpose_id'), label('donation_purpose', d.purpose_id)], [t('program'), choices.programs.find((p) => p.id === d.program_id)?.name],
            [t('source_id'), label('donor_source', d.source_id)], [t('origin'), d.is_foreign ? t('foreign') : t('local')], [t('remarks'), d.remarks], [t('recordedBy'), story.who(d.created_by)],
            [t('finance'), seeFinance && (story.entry ? <Link key="f" href={`/finance/entries/${story.entry.id}`}>{t('openEntry')}</Link> : t('noEntry'))],
          ]} />
        </div>
      </Card>
      <ReceiptCard kind="donation" id={id} receipts={story.receipts} email={d.donor?.email ?? null} canGive={giveReceipt} blocked={received ? null : tr('notReceived')} note={story.taxReason ? tr('noTax', { reason: tr(`reasons.${story.taxReason}`) }) : null} />
      <Card>
        <CardBar>{t('history')}</CardBar>
        <PlainTable caption={t('history')} empty={t('noHistory')} headers={[t('changedOn'), t('fromStatus'), t('toStatus'), t('reason'), t('by')]}
          rows={story.changes.map((c) => ({ key: c.id, cells: [formatDate(c.changed_on, locale), label('donation_status', c.from_status_id), label('donation_status', c.to_status_id), c.reason ?? '', c.by ?? ''] }))} />
      </Card>
    </>
  );
}
