import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { HBars } from '@/components/patterns/HBars';
import { PairChart } from '@/components/patterns/PairChart';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BudgetBars } from '@/features/budgets/components/BudgetBars';
import { donationChoices } from '@/features/donations/queries';
import { donationSummary, receivedOf, yearStartMonth } from '@/features/donor-reports/queries';
import { financeDashboard } from '@/features/finance-dashboard/queries';
import { governanceOverview } from '@/features/governance-overview/queries';
import { hrNumbers } from '@/features/hr-dashboard/queries';
import { marketingNumbers } from '@/features/marketing-dashboard/queries';
import { photosById } from '@/features/photos/queries';
import { readiness } from '@/features/readiness/queries';
import { todayIST } from '@/lib/dates';
import { rupees } from '@/lib/finance/money';
import { yearLabel, yearStart } from '@/lib/finance/year';
import { mustHaves } from '@/lib/governance/status';
import { addDays } from '@/lib/hr/calendar';
import type { Locale } from '@/lib/i18n/config';
import { formatCompactINR, formatDate, formatMonth, formatNumber } from '@/lib/i18n/format';
import { listValues } from '@/lib/org/lists';
import { bestPhotos, programNow } from '../queries';
import { BoxNumbers, HomeBox, type BoxNumber } from './HomeBox';

/** `open` has the pages in the menu of this person: only their numbers are shown. */
type Props = { org: string; title: string; open: Set<string> };

const setup = async () => ({ locale: (await getLocale()) as Locale, t: await getTranslations('home.box') });

export async function FinanceBox({ org, title }: Props) {
  const [{ locale, t }, d] = await Promise.all([setup(), financeDashboard(org)]);
  const inr = (n: number) => rupees(n, locale);
  const max = Math.max(1, ...d.months.flatMap((m) => [m.income, m.expense]));
  const year = `from=${d.year_start}&to=${todayIST()}`;
  return (
    <HomeBox module="finance" title={title} href="/finance" size="full">
      <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="flex flex-col gap-4">
          <div>
            <p className="text-sm text-muted-foreground">{t('balance')}</p>
            <p className="font-mono text-4xl font-bold tracking-tight">{inr(d.balance)}</p>
          </div>
          <p className="text-sm font-semibold text-muted-foreground">{t('inYear', { year: yearLabel(d.year_start) })}</p>
          <BoxNumbers items={[{ label: t('cameIn'), value: inr(d.year_income), href: `/finance/reports?${year}` }, { label: t('spent'), value: inr(d.year_expense), href: `/finance/reports?${year}` }]} />
          {d.waiting > 0 && <p className="text-sm">{t('entriesWaiting', { n: Number(d.waiting) })}</p>}
          <div><Button asChild><Link href="/finance" className="no-underline">{t('openFinance')}</Link></Button></div>
        </div>
        <PairChart
          title={t('byMonth')} names={[t('cameIn'), t('spent')]} tableLabel={t('asTable')} max={max} axis={[0, 1, 2, 3, 4].map((i) => formatCompactINR((max * i) / 4, locale))}
          points={d.months.map((m) => ({ label: formatMonth(m.month, locale, true), full: formatMonth(m.month, locale), a: m.income, b: m.expense }))} texts={d.months.map((m) => [inr(m.income), inr(m.expense)])}
        />
      </div>
    </HomeBox>
  );
}

export async function ProgramBox({ org, title, open }: Props) {
  const today = todayIST();
  const [{ locale, t }, n, money] = await Promise.all([setup(), programNow(org), open.has('/finance/budgets') ? financeDashboard(org) : null]);
  const num = (v: number) => formatNumber(v, locale);
  const scheduled = '/program/services/scheduled';
  const items: BoxNumber[] = [
    ...(open.has('/program/beneficiaries') ? [{ label: t('beneficiaries', { count: n.beneficiaries }), value: num(n.beneficiaries), href: '/program/beneficiaries' }] : []),
    ...(open.has(scheduled) ? [{ label: t('upcoming', { count: n.upcoming }), value: num(n.upcoming), href: `${scheduled}?f_on_from=${today}` }, { label: t('late'), value: num(n.late), href: `${scheduled}?f_on_to=${addDays(today, -1)}`, late: n.late > 0 }] : []),
  ];
  return (
    <HomeBox module="program" title={title} href={['/program/overview', '/program/programs', '/program/beneficiaries', scheduled].find((x) => open.has(x))} size="wide">
      <BoxNumbers items={items} />
      {money && money.budgets.length > 0 && <><p className="text-sm font-semibold text-muted-foreground">{t('budgets')}</p><BudgetBars items={money.budgets.slice(0, 3)} linked /></>}
    </HomeBox>
  );
}

export async function GovernanceBox({ org, title }: Props) {
  const today = todayIST();
  const locale = (await getLocale()) as Locale;
  const [{ t }, o, papers, lists, tg] = await Promise.all([setup(), governanceOverview(org, today), readiness(org), listValues(org, ['filing_type'], locale), getTranslations('gov.over')]);
  const must = mustHaves(papers);
  const share = must.all ? (must.have / must.all) * 100 : 100;
  const filings = o.filings.map((f) => ({ ...f, late: f.due_on < today, name: lists.filing_type.find((x) => x.id === f.type_id)?.label ?? '' }));
  const rows = [
    ...filings.filter((f) => f.late).map((f) => ({ key: f.id, late: true, href: '/governance/filings?f_state=overdue', text: tg('filingLate', { name: f.name, period: f.period, date: formatDate(f.due_on, locale) }) })),
    ...(o.next ? [{ key: o.next.id, late: false, href: `/governance/meetings/${o.next.id}`, text: t('meetingOn', { name: o.next.title, date: formatDate(o.next.meets_on, locale) }) }] : []),
    ...filings.filter((f) => !f.late).map((f) => ({ key: f.id, late: false, href: '/governance/filings', text: tg('filingSoon', { name: f.name, period: f.period, date: formatDate(f.due_on, locale) }) })),
  ];
  return (
    <HomeBox module="governance" title={title} href="/governance" size="wide">
      <div className="flex flex-wrap items-center gap-5">
        <Link href="/governance/readiness" className="flex flex-col items-center gap-1 text-foreground no-underline hover:underline">
          <svg viewBox="0 0 120 120" className="size-28" role="img" aria-label={t('papersOf', { n: must.have, all: must.all })}>
            <circle cx="60" cy="60" r="48" fill="none" stroke="var(--secondary)" strokeWidth="14" />
            {share > 0 && <circle cx="60" cy="60" r="48" fill="none" stroke="var(--series-1)" strokeWidth="14" strokeLinecap="round" pathLength={100} strokeDasharray={`${share} 100`} transform="rotate(-90 60 60)" />}
            <text x="60" y="68" textAnchor="middle" fontSize="24" fontWeight="700" fill="currentColor">{t('of', { n: formatNumber(must.have, locale), all: formatNumber(must.all, locale) })}</text>
          </svg>
          <span className="text-sm text-muted-foreground">{t('papersReady')}</span>
        </Link>
        <div className="min-w-48 flex-1">
          {rows.length ? (
            <ul className="flex flex-col divide-y divide-border">
              {rows.slice(0, 5).map((r) => <li key={r.key} className="flex flex-wrap items-center gap-2 py-2 text-sm first:pt-0 last:pb-0">{r.late && <Badge tone="bad">{tg('late')}</Badge>}<Link href={r.href}>{r.text}</Link></li>)}
            </ul>
          ) : <p className="text-sm text-muted-foreground">{t('nothingDue')}</p>}
          {o.counts.overdue > filings.filter((f) => f.late).length || rows.length > 5 ? <p className="mt-2 text-sm"><Link href="/governance">{t('seeAll')}</Link></p> : null}
        </div>
      </div>
    </HomeBox>
  );
}

export async function FundraisingBox({ org, title, open }: Props) {
  const today = todayIST();
  const from = yearStart(today, await yearStartMonth(org));
  const locale = (await getLocale()) as Locale;
  const [{ t }, rows, { lists }] = await Promise.all([setup(), donationSummary(org, from, today), donationChoices(org, locale)]);
  const got = receivedOf(rows);
  const purposes = rows.filter((r) => r.part === 'purpose').sort((a, b) => b.amount - a.amount).slice(0, 3);
  const most = Math.max(1, ...purposes.map((p) => p.amount));
  const summary = open.has('/fundraising/summary') ? '/fundraising/summary' : undefined;
  return (
    <HomeBox module="fundraising" title={title} href={summary ?? '/fundraising/donations'}>
      <BoxNumbers items={[{ label: t('receivedFrom', { donors: got.donors, year: yearLabel(from) }), value: rupees(got.amount, locale), href: summary }]} />
      {purposes.length > 0 && <HBars items={purposes.map((p) => ({ id: p.key ?? 'none', label: lists.donation_purpose.find((x) => x.id === p.key)?.label ?? t('noPurpose'), value: rupees(p.amount, locale), percent: (p.amount / most) * 100 }))} />}
    </HomeBox>
  );
}

export async function HrBox({ org, title, open }: Props) {
  const today = todayIST();
  const leave = open.has('/hr/leave');
  const [{ locale, t }, n] = await Promise.all([setup(), hrNumbers(org, today, { pay: false, leave })]);
  const num = (v: number) => formatNumber(v, locale);
  return (
    <HomeBox module="hr" title={title} href="/hr">
      <BoxNumbers items={[
        n.marked ? { label: t('presentToday'), value: t('of', { n: num(n.present), all: num(n.active.length) }), href: open.has('/hr/attendance') ? '/hr/attendance' : undefined } : { label: t('staff', { count: n.active.length }), value: num(n.active.length), href: '/hr/employees' },
        ...(leave ? [{ label: t('leaveWaiting', { count: n.waiting }), value: num(n.waiting), href: '/hr/leave' }] : []),
      ]} />
      <ul className="flex flex-col gap-1.5 text-sm text-muted-foreground">
        {!n.marked && n.active.length > 0 && <li>{t('notMarked')}</li>}
        {n.onLeave > 0 && <li>{t('onLeave', { n: n.onLeave })}</li>}
        {n.missing.length > 0 && <li><Link href="/hr">{t('missingPapers', { n: n.missing.length })}</Link></li>}
      </ul>
    </HomeBox>
  );
}

export async function MarketingBox({ org, title, open }: Props) {
  const gallery = open.has('/marketing/gallery');
  const [{ locale, t }, n, best] = await Promise.all([setup(), marketingNumbers(org), gallery ? bestPhotos(org) : []]);
  const photos = best.length ? await photosById(org, best) : [];
  const num = (v: number) => formatNumber(v, locale);
  const items: BoxNumber[] = [
    ...(gallery ? [{ label: t('approved', { count: n('approved') }), value: num(n('approved')), href: '/marketing/gallery' }] : []),
    ...(open.has('/marketing/review') ? [{ label: t('toReview'), value: num(n('waiting')), href: '/marketing/review' }] : []),
    ...(open.has('/marketing/calendar') ? [{ label: t('posts', { count: n('posts') }), value: num(n('posts')), href: '/marketing/calendar' }] : []),
  ];
  return (
    <HomeBox module="marketing" title={title} href={['/marketing', '/marketing/gallery', '/marketing/upload'].find((x) => open.has(x))}>
      <BoxNumbers items={items} />
      {photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-2">
          {photos.map((p) => (
            <li key={p.id}>
              <Link href={`/marketing/photos/${p.id}`} aria-label={t('photoOf', { place: p.label })} className="block aspect-square overflow-hidden rounded-md bg-secondary">
                {/* eslint-disable-next-line @next/next/no-img-element -- a private picture with a short address of its own */}
                {p.thumb && <img src={p.thumb} alt="" className="size-full object-cover" />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </HomeBox>
  );
}

/** The boxes and the page each of them needs. A module without its page, or without a box, stays a plain tile. */
export const BOXES = [
  { module: 'finance', needs: ['/finance'], size: 'full', Box: FinanceBox },
  { module: 'program', needs: ['/program/beneficiaries', '/program/services/scheduled'], size: 'wide', Box: ProgramBox },
  { module: 'governance', needs: ['/governance'], size: 'wide', Box: GovernanceBox },
  { module: 'fundraising', needs: ['/fundraising/donations'], size: 'small', Box: FundraisingBox },
  { module: 'hr', needs: ['/hr'], size: 'small', Box: HrBox },
  { module: 'marketing', needs: ['/marketing/gallery', '/marketing/review', '/marketing/calendar'], size: 'small', Box: MarketingBox },
] as const;
