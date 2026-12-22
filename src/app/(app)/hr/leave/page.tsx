import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { Button } from '@/components/ui/button';
import { BalanceTable, LeaveButton, LeaveTable } from '@/features/leave/components/LeaveViews';
import { hrPeople, leaveBalances, leaveTypes, listLeave, pendingLeave } from '@/features/leave/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { localName } from '@/lib/i18n/label';
import { parseListQuery, withParams } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.leave'))('title') };
}
const STATUSES = ['pending', 'approved', 'rejected', 'cancelled'];

export default async function LeavePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/hr/leave');
  const me = await requirePermission('hr.leave.view');
  const org = me.organization.id;
  const sp = await searchParams;
  const q = parseListQuery(sp, { filters: ['status', 'employee_id', 'type_id'], sorts: ['starts_on'] });
  const [people, types, balances, waiting, list, canDecide, locale, t, tc] = await Promise.all([
    hrPeople(org), leaveTypes(org), leaveBalances(org), pendingLeave(org), listLeave(org, q), can('hr.leave.approve'), getLocale(), getTranslations('hr.leave'), getTranslations('admin')]);
  const names = people.map((p) => ({ id: p.id, name: `${p.name} (${p.code})` }));
  const active = names.filter((p) => people.find((x) => x.id === p.id)?.active);
  const query = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : []))).toString();
  const pages = Math.ceil(list.total / q.size);
  const pager = pages > 1 && (
    <div className="flex items-center justify-end gap-2 text-sm">
      {q.page > 1 && <Button asChild size="sm" variant="outline"><Link href={`/hr/leave${withParams(query, { page: String(q.page - 1) })}`} className="no-underline">{t('newer')}</Link></Button>}
      <span>{t('page', { n: q.page, all: pages })}</span>
      {q.page < pages && <Button asChild size="sm" variant="outline"><Link href={`/hr/leave${withParams(query, { page: String(q.page + 1) })}`} className="no-underline">{t('older')}</Link></Button>}
    </div>
  );
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} intro={t('intro')}>{canDecide && <LeaveButton types={types} balances={balances} people={active} today={todayIST()} />}</PageHead>
      <LeaveTable rows={waiting} types={types} people={names} title={t('toDecide', { n: waiting.length })} canDecide={canDecide} balances={balances} />
      <SearchForm fields={[
        { param: 'f_employee_id', label: t('employee'), type: 'select', options: names.map((p) => ({ value: p.id, label: p.name })) }, { param: 'f_type_id', label: t('type'), type: 'select', options: types.map((x) => ({ value: x.id, label: localName(locale, x.name, x.name_hi) })) },
        { param: 'f_status', label: t('status'), type: 'select', options: STATUSES.map((s) => ({ value: s, label: t(`statuses.${s}`) })) }]} />
      <LeaveTable rows={list.rows} types={types} people={names} title={t('all')} canDecide={canDecide} balances={balances} footer={pager} />
      <BalanceTable people={active} types={types} balances={balances} />
    </>
  );
}
