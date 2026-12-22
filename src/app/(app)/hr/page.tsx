import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { HBars } from '@/components/patterns/HBars';
import { KpiCards } from '@/components/patterns/KpiCards';
import { PageHead } from '@/components/patterns/PageHead';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { employeeChoices } from '@/features/employees/queries';
import { hrNumbers } from '@/features/hr-dashboard/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { rupees } from '@/lib/finance/money';
import { showFlex } from '@/lib/forms/flex-values';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatNumber } from '@/lib/i18n/format';
import { localName } from '@/lib/i18n/label';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.dash'))('title') };
}

export default async function HrDashboardPage() {
  await requireUser('/hr');
  const me = await requirePermission('hr.employee.view');
  const locale = (await getLocale()) as Locale;
  const [pay, leave, edit, attendance] = await Promise.all([can('hr.pay.view'), can('hr.leave.view'), can('hr.employee.edit'), can('hr.attendance')]);
  const [n, choices, t, tc] = await Promise.all([hrNumbers(me.organization.id, todayIST(), { pay, leave }), employeeChoices(me.organization.id, locale), getTranslations('hr.dash'), getTranslations('admin')]);
  const num = (v: number) => formatNumber(v, locale);
  const gender = choices.form.sections.flatMap((s) => s.fields).find((f) => f.key === 'gender');
  const bars = (labelOf: (e: (typeof n.active)[number]) => string) => {
    const by = new Map<string, number>();
    for (const e of n.active) by.set(labelOf(e), (by.get(labelOf(e)) ?? 0) + 1);
    return [...by].sort((a, b) => b[1] - a[1]).map(([label, v]) => ({ id: label, label, value: num(v), percent: (v / n.active.length) * 100 }));
  };
  const todo = [
    ...n.missing.map((e) => ({ key: `m${e.id}`, href: `/hr/employees/${e.id}`, text: t('missingOf', { name: e.name, n: e.n }) })), ...n.noPay.map((e) => ({ key: `p${e.id}`, href: `/hr/employees/${e.id}?tab=pay`, text: t('noPayOf', { name: e.name }) })),
    ...n.probation.map((e) => ({ key: `t${e.id}`, href: `/hr/employees/${e.id}`, text: t('probationOf', { name: e.name, date: formatDate(e.on, locale) }) })),
  ];
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')}>
        {edit && <Button asChild><Link href="/hr/inductions" className="no-underline">{t('newPerson')}</Link></Button>}
        {attendance && <Button asChild variant="quiet"><Link href="/hr/attendance" className="no-underline">{t('mark')}</Link></Button>}
      </PageHead>
      <KpiCards items={[
        { label: t('active'), value: num(n.active.length), href: '/hr/employees' }, { label: t('present'), value: n.marked ? num(n.present) : t('notMarked'), href: attendance ? '/hr/attendance' : undefined }, { label: t('onLeave'), value: num(n.onLeave), href: leave ? '/hr/leave' : undefined },
        ...(leave ? [{ label: t('waiting'), value: num(n.waiting), href: '/hr/leave', tone: n.waiting ? ('warn' as const) : undefined }] : []), { label: t('inductions'), value: num(n.inductions), href: '/hr/inductions' }, { label: t('missing'), value: num(n.missing.length), tone: n.missing.length ? 'warn' : undefined },
        ...(pay ? [{ label: t('salary'), value: rupees(n.salary, locale), note: t('salaryNote') }] : []), ...(n.holiday ? [{ label: t('holiday'), value: localName(locale, n.holiday.name, n.holiday.name_hi), note: formatDate(n.holiday.day, locale), href: '/hr/holidays' }] : []),
      ]} />
      <div className="grid items-start gap-3.5 lg:grid-cols-2">
        <Card className="space-y-3">
          <CardBar>{t('todo')}</CardBar>
          {todo.length ? <ul className="flex flex-col divide-y divide-border">{todo.slice(0, 12).map((x) => <li key={x.key} className="py-2.5 text-sm first:pt-0 last:pb-0"><Link href={x.href}>{x.text}</Link></li>)}</ul> : <p className="text-sm text-muted-foreground">{t('nothing')}</p>}
          {todo.length > 12 && <p className="text-sm text-muted-foreground">{t('more', { n: todo.length - 12 })}</p>}
        </Card>
        {n.active.length > 0 && (
          <div className="flex flex-col gap-3.5">
            <Card className="space-y-3"><CardBar>{t('byDepartment')}</CardBar><HBars items={bars((e) => choices.departments.find((d) => d.id === e.department_id)?.name ?? t('noDepartment'))} /></Card>
            {gender && <Card className="space-y-3"><CardBar>{t('byGender')}</CardBar><HBars items={bars((e) => String(showFlex(gender, (e.data as Record<string, unknown>)[gender.key], '', '')) || t('notSaid'))} /></Card>}
          </div>
        )}
      </div>
    </>
  );
}
