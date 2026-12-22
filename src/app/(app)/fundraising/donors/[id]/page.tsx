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
import { donationChoices, donationsOf } from '@/features/donations/queries';
import { DonorForm } from '@/features/donors/components/DonorForm';
import { DonorIdTab, DonorTab, DonorTrashButton } from '@/features/donors/components/DonorTabs';
import { donorChoices, donorEntries, donorIds, getDonor } from '@/features/donors/queries';
import { DonorLinksTab } from '@/features/donor-links/components/LinkViews';
import { linksOfDonor } from '@/features/donor-links/queries';
import { engagementChoices, engagementsOf } from '@/features/engagements/queries';
import { inKindLists, inKindOf } from '@/features/in-kind/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { rupees, sumMoney } from '@/lib/finance/money';
import { shownSections } from '@/lib/forms/flex-values';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatNumber } from '@/lib/i18n/format';
import { cn } from '@/lib/utils';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('fund.donor'))('file') };
}

export default async function DonorFilePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const [{ id }, { tab = 'details' }] = await Promise.all([params, searchParams]);
  await requireUser(`/fundraising/donors/${id}`);
  const me = await requirePermission('fundraising.donor.view');
  const org = me.organization.id;
  const locale = (await getLocale()) as Locale;
  const [found, choices, edit, priv, seeMoney, give, engage, seeBens, t, tc] = await Promise.all([
    getDonor(org, id), donorChoices(org, locale), can('fundraising.donor.edit'), can('fundraising.donor.private'), can('fundraising.donation.view'), can('fundraising.donation.add'), can('fundraising.engagement'), can('program.beneficiary.view'),
    getTranslations('fund.donor'), getTranslations('admin'),
  ]);
  if (!found) notFound();
  const donor = found;
  const { form } = choices;
  const live = !donor.trashed_at;
  const canEdit = edit && live;
  const tabs = shownSections(form, 'tabs', donor.type_id).filter((s) => !s.isPrivate || priv);
  const fixed = (['donations', 'goods', 'engagements', 'beneficiaries', 'ids'] as const).filter((k) => (k === 'donations' || k === 'goods' ? seeMoney : k === 'ids' ? priv : true));
  const nav = [{ key: 'details', label: t('details') }, ...fixed.map((k) => ({ key: k as string, label: t(`tabs.${k}`) })), ...tabs.map((s) => ({ key: s.key, label: s.name }))];
  const current = nav.some((n) => n.key === tab) ? tab : 'details';
  const status = choices.statuses.find((s) => s.id === donor.status_id);
  const tax = choices.taxStatuses.find((s) => s.id === donor.tax_status_id);
  const add = (href: string, label: string) => <Button asChild size="sm" variant="quiet"><Link href={href} className="text-white no-underline">{label}</Link></Button>;

  async function body() {
    switch (current) {
      case 'details':
        return <DonorForm form={form} donor={donor} readOnly={!canEdit} />;
      case 'ids':
        return <DonorIdTab donorId={id} ids={await donorIds(id)} canEdit={canEdit} />;
      case 'donations': {
        const [rows, { lists }] = await Promise.all([donationsOf(id), donationChoices(org, locale)]);
        const st = (v: string) => lists.donation_status.find((s) => s.id === v);
        const total = sumMoney(rows.filter((d) => st(d.status_id)?.behaviour === 'received').map((d) => d.amount_inr!));
        return (
          <Card>
            <CardBar>{t('tabs.donations')}{give && live && add(`/fundraising/donations/new?donor=${id}`, t('donate'))}</CardBar>
            {rows.length > 0 && <p className="text-sm text-muted-foreground">{t('totalReceived', { amount: rupees(total, locale) })}</p>}
            <PlainTable caption={t('tabs.donations')} empty={t('noRecent')} numbers={[1]} headers={[t('date'), t('amount'), t('method'), t('plan'), t('receipt'), t('status')]}
              rows={rows.map((d) => ({ key: d.id, cells: [<Link key="d" href={`/fundraising/donations/${d.id}`}>{formatDate(d.donated_on, locale)}</Link>, rupees(Number(d.amount_inr), locale), lists.payment_method.find((x) => x.id === d.method_id)?.label, lists.donation_plan.find((x) => x.id === d.plan_id)?.label,
                d.receipts.find((r) => !r.cancelled_at)?.number ?? '', <Badge key="s" tone={st(d.status_id)?.behaviour === 'received' ? 'ok' : st(d.status_id)?.behaviour === 'waiting' ? 'warn' : 'bad'}>{st(d.status_id)?.label}</Badge>] }))} />
          </Card>
        );
      }
      case 'goods': {
        const [rows, lists] = await Promise.all([inKindOf(id), inKindLists(org, locale)]);
        return (
          <Card>
            <CardBar>{t('tabs.goods')}{give && live && add(`/fundraising/in-kind/new?donor=${id}`, t('giveGoods'))}</CardBar>
            <PlainTable caption={t('tabs.goods')} empty={t('noGoods')} numbers={[2]} headers={[t('date'), t('items'), t('value'), t('receipt')]}
              rows={rows.map((g) => ({ key: g.id, cells: [<Link key="d" href={`/fundraising/in-kind/${g.id}`}>{formatDate(g.donated_on, locale)}</Link>, `${lists.in_kind_item.find((x) => x.id === g.item_id)?.label}, ${formatNumber(Number(g.quantity), locale)} ${lists.in_kind_unit.find((x) => x.id === g.unit_id)?.label}`, rupees(Number(g.value_inr), locale),
                g.cancelled_at ? <Badge key="c" tone="bad">{t('cancelled')}</Badge> : (g.receipts.find((r) => !r.cancelled_at)?.number ?? '')] }))} />
          </Card>
        );
      }
      case 'engagements': {
        const [rows, eng, te] = await Promise.all([engagementsOf(id), engagementChoices(org, locale), getTranslations('fund.eng')]);
        return (
          <Card>
            <CardBar>{t('tabs.engagements')}{engage && live && add(`/fundraising/engagements/new?donor=${id}`, t('addEngagement'))}</CardBar>
            <PlainTable caption={t('tabs.engagements')} empty={te('none')} headers={[te('date'), te('type'), te('subject'), te('direction'), te('user')]}
              rows={rows.map((e) => ({ key: e.id, cells: [formatDate(e.engaged_on, locale), eng.lists.engagement_type.find((x) => x.id === e.type_id)?.label, engage ? <Link key="s" href={`/fundraising/engagements/${e.id}`}>{e.subject}</Link> : e.subject, te(`directions.${e.direction}`), eng.people.find((p) => p.id === e.member_id)?.name] }))} />
          </Card>
        );
      }
      case 'beneficiaries':
        return <DonorLinksTab donorId={id} links={await linksOfDonor(id)} canEdit={canEdit} canFind={seeBens} today={todayIST()} />;
      default: {
        const section = tabs.find((s) => s.key === current)!;
        return <DonorTab key={section.id} donorId={id} section={section} entries={(await donorEntries(id)).filter((e) => e.section_id === section.id)} canEdit={canEdit} />;
      }
    }
  }

  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/fundraising/donors' }]} title={t('file')} />
      <div className="grid items-start gap-3.5 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label={t('fileTabs')} className="overflow-hidden rounded-lg bg-card shadow-sm">
          <h2 className="bg-bar px-4 py-3 text-[15px] font-semibold text-white">{t('file')}</h2>
          <ul className="flex gap-1 overflow-x-auto p-2 lg:flex-col">
            {nav.map((n) => (
              <li key={n.key} className="shrink-0">
                <Link href={`/fundraising/donors/${id}?tab=${n.key}`} aria-current={n.key === current ? 'page' : undefined}
                  className={cn('block rounded-md px-3 py-2 text-sm no-underline hover:bg-muted', n.key === current ? 'bg-muted font-semibold text-foreground' : 'text-muted-foreground')}>{n.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex min-w-0 flex-col gap-3.5">
          <Card>
            <CardBar>{donor.name}</CardBar>
            {!live && <p role="status" className="rounded-md bg-bad-bg px-3 py-2 text-sm text-bad-fg">{t('inTrashNote')}</p>}
            <div className="grid gap-x-8 gap-y-2 md:grid-cols-2">
              <Details items={[[t('fileNo'), donor.file_no], [t('phone'), donor.phone], [t('email'), donor.email]]} />
              <Details items={[[t('type'), form.types.find((x) => x.id === donor.type_id)?.name], [t('status'), <Badge key="s" tone={status?.behaviour === 'closed' ? 'neutral' : 'ok'}>{status?.label}</Badge>], [t('taxStatus'), <Badge key="t" tone={tax?.behaviour === 'foreign' ? 'warn' : 'neutral'}>{tax?.label}</Badge>]]} />
            </div>
            <div className="flex flex-wrap gap-2 border-t border-border pt-3">
              <Button asChild size="sm" variant="quiet"><Link href="/fundraising/donors" className="no-underline">{t('backToSearch')}</Link></Button>
              {edit && <DonorTrashButton id={id} name={donor.name} trashed={!live} />}
            </div>
          </Card>
          {await body()}
        </div>
      </div>
    </>
  );
}
