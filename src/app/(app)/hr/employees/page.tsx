import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { EmployeeList } from '@/features/employees/components/EmployeeList';
import { EMPLOYEE_FILTERS, EMPLOYEE_SORTS, employeeChoices, listEmployees, missingPapers } from '@/features/employees/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { activeOptions } from '@/lib/forms/options';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.emp'))('title') };
}

export default async function EmployeesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/hr/employees');
  const me = await requirePermission('hr.employee.view');
  const sp = await searchParams;
  const q = parseListQuery(sp, { filters: EMPLOYEE_FILTERS, sorts: EMPLOYEE_SORTS });
  const [choices, list, missing, canEdit, t, tc] = await Promise.all([
    employeeChoices(me.organization.id, await getLocale()), listEmployees(me, q), missingPapers(me.organization.id), can('hr.employee.edit'), getTranslations('hr.emp'), getTranslations('admin'),
  ]);
  const query = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : []))).toString();
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <SearchForm fields={[
        { param: 'q', label: t('search'), type: 'text' },
        { param: 'f_status_id', label: t('status'), type: 'select', options: activeOptions(choices.lists.employee_status, (x) => x.label) },
        { param: 'f_department_id', label: t('department'), type: 'select', options: activeOptions(choices.departments, (x) => x.name) },
        { param: 'f_branch_id', label: t('branch'), type: 'select', options: activeOptions(choices.branches, (x) => x.name) },
        { param: 'f_type_id', label: t('type'), type: 'select', options: activeOptions(choices.form.types, (x) => x.name), advanced: true },
        { param: 'f_designation_id', label: t('designation'), type: 'select', options: activeOptions(choices.lists.designation, (x) => x.label), advanced: true },
      ]} />
      <EmployeeList {...list} page={q.page} pageSize={q.size} sort={q.sort} choices={choices} missing={Object.fromEntries(missing)} query={query} canEdit={canEdit} />
    </>
  );
}
