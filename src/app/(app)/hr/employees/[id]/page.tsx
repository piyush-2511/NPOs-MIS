import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { publicEnv } from '@/config/env';
import { PageHead } from '@/components/patterns/PageHead';
import { Details } from '@/components/patterns/SidePanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { EmployeeForm } from '@/features/employees/components/EmployeeForm';
import { EmployeeTab, LoginBox, PayTab, PrivateTab } from '@/features/employees/components/EmployeeTabs';
import { employeeChoices, employeeEntries, employeeLogin, employeeNames, employeePay, employeePrivate, getEmployee, missingPapers } from '@/features/employees/queries';
import { getInduction } from '@/features/inductions/queries';
import { LeaveBalances, LeaveTable } from '@/features/leave/components/LeaveViews';
import { leaveBalances, leaveOf, leaveTypes } from '@/features/leave/queries';
import { staffPage } from '@/features/staff/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { shownSections } from '@/lib/forms/flex-values';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { nameOfUser } from '@/lib/org/colleagues';
import { cn } from '@/lib/utils';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.emp'))('file') };
}

export default async function EmployeeFilePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const [{ id }, { tab = 'details' }] = await Promise.all([params, searchParams]);
  await requireUser(`/hr/employees/${id}`);
  const me = await requirePermission('hr.employee.view');
  const org = me.organization.id;
  const locale = (await getLocale()) as Locale;
  const [found, choices, canEdit, priv, seePay, editPay, seeLeave, users, t, tc] = await Promise.all([
    getEmployee(org, id), employeeChoices(org, locale), can('hr.employee.edit'), can('hr.employee.private'), can('hr.pay.view'), can('hr.pay.edit'), can('hr.leave.view'), can('admin.users'), getTranslations('hr.emp'), getTranslations('admin'),
  ]);
  if (!found) notFound();
  if (!found.code) redirect(`/hr/inductions/${id}`);
  const e = found;
  const today = todayIST();
  const sections = shownSections(choices.form, 'tabs', e.type_id).filter((s) => !s.isPrivate || priv);
  const fixed = (['ids', 'pay', 'leave', 'login', 'induction'] as const).filter((k) => (k === 'ids' ? priv : k === 'pay' ? seePay : k === 'leave' ? seeLeave : true));
  const nav = [{ key: 'details', label: t('details') }, ...sections.map((s) => ({ key: s.key, label: s.name })), ...fixed.map((k) => ({ key: k as string, label: t(`tabs.${k}`) }))];
  const current = nav.some((n) => n.key === tab) ? tab : 'details';
  const status = choices.lists.employee_status.find((s) => s.id === e.status_id);
  const missing = (await missingPapers(org)).get(id) ?? [];
  const label = (list: { id: string; label: string }[], v: string | null) => list.find((x) => x.id === v)?.label;

  async function body() {
    switch (current) {
      case 'details': {
        const names = await employeeNames(org);
        return <EmployeeForm key={e.updated_at} choices={choices} names={names} employee={e} today={today} readOnly={!canEdit} />;
      }
      case 'ids':
        return <PrivateTab employeeId={id} data={await employeePrivate(id)} canEdit={canEdit} name={e.name} />;
      case 'pay': {
        const rows = await employeePay(id);
        return <PayTab employeeId={id} rows={rows} canEdit={editPay} startMonth={rows.length ? today.slice(0, 7) : e.joined_on.slice(0, 7)} />;
      }
      case 'leave': {
        const [types, balances, rows] = await Promise.all([leaveTypes(org), leaveBalances(org, id), leaveOf(id)]);
        return <><LeaveBalances types={types} balances={balances} /><LeaveTable rows={rows} types={types} title={t('tabs.leave')} /></>;
      }
      case 'login': {
        const [login, staff] = await Promise.all([employeeLogin(org, e), users && !e.member_id ? staffPage(me) : null]);
        return <LoginBox employee={{ id, name: e.name, email: e.email }} login={login} canEdit={canEdit} options={staff?.options ?? null} loginUrl={`${publicEnv.NEXT_PUBLIC_APP_URL}/login`} />;
      }
      case 'induction': {
        const [i, nameOf] = await Promise.all([getInduction(id), nameOfUser(org)]);
        return (
          <Card className="space-y-3">
            <CardBar>{t('tabs.induction')}</CardBar>
            {i?.finished_at ? (
              <Details items={[[t('finishedOn'), formatDate(i.finished_at, locale)], [t('finishedBy'), nameOf(i.finished_by)], [t('acceptedOn'), i.policies_on ? formatDate(i.policies_on, locale) : null],
                [t('accepted'), choices.lists.staff_policy.filter((p) => i.policies.includes(p.id)).map((p) => p.label).join(', ')]]} />
            ) : <p className="text-sm text-muted-foreground">{t('noInduction')}</p>}
          </Card>
        );
      }
      default: {
        const section = sections.find((s) => s.key === current)!;
        return <EmployeeTab key={section.id} employeeId={id} section={section} entries={(await employeeEntries(id)).filter((x) => x.section_id === section.id)} canEdit={canEdit} />;
      }
    }
  }

  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/hr/employees' }]} title={t('file')} />
      <div className="grid items-start gap-3.5 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label={t('fileTabs')} className="overflow-hidden rounded-lg bg-card shadow-sm">
          <h2 className="bg-bar px-4 py-3 text-[15px] font-semibold text-white">{t('file')}</h2>
          <ul className="flex gap-1 overflow-x-auto p-2 lg:flex-col">
            {nav.map((n) => (
              <li key={n.key} className="shrink-0">
                <Link href={`/hr/employees/${id}?tab=${n.key}`} aria-current={n.key === current ? 'page' : undefined}
                  className={cn('block rounded-md px-3 py-2 text-sm no-underline hover:bg-muted', n.key === current ? 'bg-muted font-semibold text-foreground' : 'text-muted-foreground')}>{n.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex min-w-0 flex-col gap-3.5">
          <Card className="space-y-3">
            <CardBar>{e.name}</CardBar>
            <div className="grid gap-x-8 gap-y-2 md:grid-cols-2">
              <Details items={[[t('code'), e.code], [t('designation'), label(choices.lists.designation, e.designation_id)], [t('department'), choices.departments.find((d) => d.id === e.department_id)?.name]]} />
              <Details items={[[t('status'), <Badge key="s" tone={status?.behaviour === 'left' ? 'neutral' : e.left_on ? 'warn' : 'ok'}>{status?.label}</Badge>], [t('joined'), formatDate(e.joined_on, locale)],
                [t('missing'), missing.length ? missing.map((m) => label(choices.lists.staff_document, m)).join(', ') : t('nothing')]]} />
            </div>
            <div className="flex flex-wrap gap-2 border-t border-border pt-3">
              <Button asChild size="sm" variant="quiet"><Link href="/hr/employees" className="no-underline">{t('back')}</Link></Button>
              <Button asChild size="sm" variant="quiet"><a href={`/api/staff-cards/${id}`} target="_blank" rel="noreferrer" className="no-underline">{t('idCard')}</a></Button>
            </div>
          </Card>
          {await body()}
        </div>
      </div>
    </>
  );
}
