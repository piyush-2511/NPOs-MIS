import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { Details } from '@/components/patterns/SidePanel';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { Checks, EntryStatus } from '@/features/finance-entries/components/parts';
import { ReviewButtons } from '@/features/finance-entries/components/ReviewButtons';
import { getEntry } from '@/features/finance-entries/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { rupees } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.entries'))('entry') };
}

export default async function EntryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/finance/entries/${id}`);
  const me = await requirePermission('finance.view');
  const [e, canAdd, canReview, seeDonations, t, tf, tc] = await Promise.all([
    getEntry(me, id), can('finance.entry.add'), can('finance.review'), can('fundraising.donation.view'), getTranslations('finance.entries'), getTranslations('finance'), getTranslations('admin'),
  ]);
  if (!e) notFound();
  const locale = (await getLocale()) as Locale;
  const locked = e.status === 'exported' ? 'exported' : e.origin !== 'typed' ? e.origin : null;
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: tf('crumb') }, { label: t('title'), href: '/finance/entries' }]} title={t('entry')}>
        {canAdd && !locked && <Button asChild variant="quiet"><Link href={`/finance/entries/${id}/edit`} className="no-underline">{tc('edit')}</Link></Button>}
      </PageHead>
      <Card className="max-w-3xl">
        <CardBar>{t(`kinds.${e.kind}`)} · {rupees(e.amount, locale)}</CardBar>
        <Details
          items={[
            [t('status'), <EntryStatus key="s" status={e.status} />],
            [t('date'), formatDate(e.entry_date, locale)], [t('category'), e.category?.label], [t(`party_${e.kind}`), e.party], [t('account'), e.source?.label],
            [t('program'), e.program?.name ?? t('noProgram')], [t('narration'), e.narration],
            [t('voucher'), e.file_id ? <a key="b" href={`/api/files/${e.file_id}`} target="_blank" rel="noreferrer">{t('openBill')}</a> : t('noBill')],
            [t('voucherNo'), e.voucher_no ?? t('voucherNoLater')], [t('recordedBy'), e.recordedBy],
            [e.status === 'rejected' ? t('rejectedBy') : t('approvedBy'), e.reviewedBy && e.reviewed_at ? t('byOn', { name: e.reviewedBy, date: formatDate(e.reviewed_at, locale) }) : null],
            [t('note'), e.review_note],
            [t('claim'), e.claim && <Link key="c" href={`/claims/${e.claim.id}`}>{e.claim.number}</Link>],
            [t('donation'), e.origin === 'donation' && seeDonations && <Link key="d" href={`/fundraising/donations/${e.origin_id}`}>{t('openDonation')}</Link>],
          ]}
        />
        {e.checks && <div className="mt-4 flex flex-wrap items-center gap-2 text-sm"><span className="text-muted-foreground">{t('checksTitle')}</span><Checks checks={e.checks} /></div>}
        {locked && <p className="mt-4 rounded-md bg-info-bg px-3 py-2 text-sm text-info-fg">{t(`locked.${locked}`)}</p>}
        {e.status === 'pending' && canReview && <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4"><ReviewButtons entry={{ id: e.id, amount: e.amount, party: e.party }} after="/finance/review" /></div>}
      </Card>
    </>
  );
}
