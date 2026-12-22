import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { HBars } from '@/components/patterns/HBars';
import { KpiCards } from '@/components/patterns/KpiCards';
import { PageHead } from '@/components/patterns/PageHead';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { governanceOverview } from '@/features/governance-overview/queries';
import { readiness } from '@/features/readiness/queries';
import { SECTIONS } from '@/features/readiness/schema';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { isRenewed, readyPercent, registrationState } from '@/lib/governance/status';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatNumber } from '@/lib/i18n/format';
import { listValues } from '@/lib/org/lists';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('gov.over'))('title') };
}

type Todo = { key: string; href: string; text: string; bad?: boolean };

export default async function GovernancePage() {
  await requireUser('/governance');
  const me = await requirePermission('governance.view');
  const org = me.organization.id;
  const today = todayIST();
  const locale = (await getLocale()) as Locale;
  const [o, papers, lists, canPlan, t, tr, tc] = await Promise.all([governanceOverview(org, today), readiness(org), listValues(org, ['filing_type', 'registration_type'], locale), can('governance.meeting.edit'), getTranslations('gov.over'), getTranslations('gov.ready'), getTranslations('admin')]);
  const num = (v: number) => formatNumber(v, locale);
  const day = (d: string) => formatDate(d, locale);
  const label = (list: 'filing_type' | 'registration_type', id: string) => lists[list].find((x) => x.id === id)?.label ?? '';
  const items = papers.filter((p) => p.active);
  const must = items.filter((p) => p.must_have && p.result !== 'not_needed');
  const have = must.filter((p) => p.result === 'yes').length;
  const ending = o.registrations.filter((r) => registrationState(today, r.valid_to) !== 'valid' && !isRenewed(r, o.registrations));
  const todo: Todo[] = [
    ...o.filings.filter((f) => f.due_on < today).map((f) => ({ key: f.id, href: '/governance/filings?f_state=overdue', text: t('filingLate', { name: label('filing_type', f.type_id), period: f.period, date: day(f.due_on) }), bad: true })),
    ...ending.filter((r) => r.valid_to! < today).map((r) => ({ key: r.id, href: '/governance/registrations', text: t('regLate', { name: label('registration_type', r.type_id), date: day(r.valid_to!) }), bad: true })),
    ...o.unsigned.map((m) => ({ key: m.id, href: `/governance/meetings/${m.id}`, text: t(m.written ? 'sign' : 'write', { name: m.title, date: day(m.meets_on) }) })),
    ...o.policies.map((p) => ({ key: p.id, href: '/governance/policies', text: t('policyLate', { name: p.title, date: day(p.review_on) }) })),
    ...o.follow.map((r) => ({ key: r.id, href: '/governance/resolutions?f_follow=open', text: t('followLate', { number: r.number, date: day(r.follow_up_due!) }) })),
    ...o.filings.filter((f) => f.due_on >= today).map((f) => ({ key: f.id, href: '/governance/filings', text: t('filingSoon', { name: label('filing_type', f.type_id), period: f.period, date: day(f.due_on) }) })),
    ...ending.filter((r) => r.valid_to! >= today).map((r) => ({ key: r.id, href: '/governance/registrations', text: t('regSoon', { name: label('registration_type', r.type_id), date: day(r.valid_to!) }) })),
    ...o.terms.map((b) => ({ key: b.id, href: '/governance/board', text: t('termSoon', { name: b.name, date: day(b.ends_on!) }) })),
    ...(o.counts.fees ? [{ key: 'fees', href: '/governance/members?f_fee=due', text: t('fees', { n: o.counts.fees }) }] : []),
  ];
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')}>{canPlan && <Button asChild><Link href="/governance/meetings/new" className="no-underline">{t('plan')}</Link></Button>}</PageHead>
      <KpiCards items={[
        { label: t('board'), value: num(o.counts.board), href: '/governance/board' },
        { label: t('next'), value: o.next ? day(o.next.meets_on) : t('noMeeting'), note: o.next ? `${o.next.title}, ${o.next.starts_at.slice(0, 5)}` : undefined, href: o.next ? `/governance/meetings/${o.next.id}` : '/governance/meetings' },
        { label: t('resolutions'), value: num(o.counts.resolutions), note: t('thisYear'), href: '/governance/resolutions' },
        { label: t('policies'), value: num(o.counts.policies), href: '/governance/policies', ...(o.counts.policies ? { tone: 'warn' as const, note: t('dateGone') } : {}) },
        { label: t('overdue'), value: num(o.counts.overdue), href: '/governance/filings?f_state=overdue', ...(o.counts.overdue ? { tone: 'bad' as const, note: t('dateGone') } : {}) },
        { label: t('ready'), value: t('readyOf', { n: have, all: must.length }), href: '/governance/readiness' },
      ]} />
      <div className="grid items-start gap-3.5 lg:grid-cols-2">
        <Card className="space-y-3">
          <CardBar>{t('todo')}</CardBar>
          {todo.length ? <ul className="flex flex-col divide-y divide-border">{todo.slice(0, 15).map((x) => <li key={x.key} className="flex flex-wrap items-center gap-2 py-2.5 text-sm first:pt-0 last:pb-0">{x.bad && <Badge tone="bad">{t('late')}</Badge>}<Link href={x.href}>{x.text}</Link></li>)}</ul> : <p className="text-sm text-muted-foreground">{t('nothing')}</p>}
          {todo.length > 15 && <p className="text-sm text-muted-foreground">{t('more', { n: todo.length - 15 })}</p>}
        </Card>
        <Card className="space-y-3">
          <CardBar>{tr('title')}</CardBar>
          <HBars items={SECTIONS.map((s) => ({ s, p: readyPercent(items.filter((i) => i.section === s).map((i) => i.result)) })).map(({ s, p }) => ({ id: s, label: tr(`sections.${s}`), href: '/governance/readiness', value: tr('percent', { n: p }), percent: p }))} />
        </Card>
      </div>
    </>
  );
}
