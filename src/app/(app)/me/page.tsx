import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { Details } from '@/components/patterns/SidePanel';
import { Card, CardBar } from '@/components/ui/card';
import { RegisterTable } from '@/features/attendance/components/AttendanceViews';
import { myRegister } from '@/features/attendance/queries';
import { myEmployee } from '@/features/employees/queries';
import { LeaveBalances, LeaveButton, LeaveTable } from '@/features/leave/components/LeaveViews';
import { holidaysBetween, leaveBalances, leaveOf, leaveTypes } from '@/features/leave/queries';
import { PayslipList } from '@/features/payroll/components/PayrollViews';
import { payslipsOf } from '@/features/payroll/queries';
import { requireUser } from '@/lib/auth/user';
import { requireOrgModule } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { addDays, isMonth } from '@/lib/hr/calendar';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { localName } from '@/lib/i18n/label';
import { listValues } from '@/lib/org/lists';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.me'))('title') };
}

/** Own leave, attendance and payslips, for everyone whose login is connected to their staff record. */
export default async function MyWorkPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  await requireUser('/me');
  const me = await requireOrgModule('hr');
  const [e, t, tc] = await Promise.all([myEmployee(me), getTranslations('hr.me'), getTranslations('admin')]);
  if (!e) return <><PageHead home={tc('home')} title={t('title')} /><Card className="space-y-3"><p className="text-sm">{t('notLinked')}</p></Card></>;
  const org = me.organization.id;
  const today = todayIST();
  const sp = await searchParams;
  const month = isMonth(sp.month) ? sp.month : today.slice(0, 7);
  const locale = (await getLocale()) as Locale;
  const [types, balances, leave, slips, reg, holidays, { designation }] = await Promise.all([
    leaveTypes(org), leaveBalances(org, e.id), leaveOf(e.id), payslipsOf(e.id), myRegister(org, e, month, today), holidaysBetween(org, today, addDays(today, 120)), listValues(org, ['designation'], locale)]);
  const next = holidays.filter((h) => !h.branch_id || h.branch_id === e.branch_id).slice(0, 3);
  return (
    <>
      <PageHead home={tc('home')} title={t('title')}><LeaveButton types={types} balances={balances} employeeId={e.id} today={today} /></PageHead>
      <Card className="space-y-3">
        <CardBar>{e.name}</CardBar>
        <Details items={[[t('code'), e.code], [t('job'), designation.find((x) => x.id === e.designation_id)?.label], [t('joined'), formatDate(e.joined_on, locale)], [t('nextHolidays'), next.map((h) => `${localName(locale, h.name, h.name_hi)} (${formatDate(h.day, locale)})`).join(', ') || null]]} />
      </Card>
      <LeaveBalances types={types.filter((x) => x.active)} balances={balances} />
      <LeaveTable rows={leave} types={types} title={t('myLeave')} mine />
      <RegisterTable own days={reg.days} rows={[{ id: e.id, name: e.name, code: e.code!, cells: reg.cells, counts: reg.counts }]} month={month} title={t('myAttendance')} />
      <PayslipList rows={slips} />
    </>
  );
}
