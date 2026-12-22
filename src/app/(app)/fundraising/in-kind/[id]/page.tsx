import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Details } from '@/components/patterns/SidePanel';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { ReceiptCard } from '@/features/donations/components/ReceiptCard';
import { receiptsOf } from '@/features/donations/queries';
import { CancelGift } from '@/features/in-kind/components/InKindViews';
import { getInKind, inKindLists } from '@/features/in-kind/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { rupees } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatNumber } from '@/lib/i18n/format';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('fund.goods'))('gift') };
}

export default async function InKindGiftPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/fundraising/in-kind/${id}`);
  const me = await requirePermission('fundraising.donation.view');
  const locale = (await getLocale()) as Locale;
  const [g, lists, edit, status, receipt, t, tc] = await Promise.all([
    getInKind(me.organization.id, id), inKindLists(me.organization.id, locale), can('fundraising.donation.add'), can('fundraising.donation.status'), can('fundraising.receipt'), getTranslations('fund.goods'), getTranslations('admin')]);
  if (!g) notFound();
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/fundraising/in-kind' }]} title={t('gift')}>
        {status && !g.cancelled_at && <CancelGift id={id} />}
        {edit && !g.cancelled_at && <Button asChild variant="quiet"><Link href={`/fundraising/in-kind/${id}/edit`} className="no-underline">{tc('edit')}</Link></Button>}
      </PageHead>
      <Card>
        <CardBar>{g.donor?.name}</CardBar>
        {g.cancelled_at && <p role="status" className="rounded-md bg-bad-bg px-3 py-2 text-sm text-bad-fg">{t('cancelledNote', { reason: g.cancel_reason ?? '' })}</p>}
        <Details items={[
          [t('donor'), g.donor && <Link key="d" href={`/fundraising/donors/${g.donor.id}`}>{[g.donor.name, g.donor.file_no].join(', ')}</Link>], [t('date'), formatDate(g.donated_on, locale)],
          [t('items'), `${lists.in_kind_item.find((x) => x.id === g.item_id)?.label}, ${formatNumber(Number(g.quantity), locale)} ${lists.in_kind_unit.find((x) => x.id === g.unit_id)?.label}`],
          [t('description'), g.description], [t('value'), rupees(Number(g.value_inr), locale)], [t('remarks'), g.remarks],
        ]} />
      </Card>
      <ReceiptCard kind="in_kind" id={id} receipts={await receiptsOf('in_kind', id)} email={g.donor?.email ?? null} canGive={receipt} blocked={g.cancelled_at ? t('cancelled') : null} />
    </>
  );
}
