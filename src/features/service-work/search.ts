import type { SearchField } from '@/components/patterns/SearchForm';
import type { ServiceChoices } from './queries';

type T = (key: string) => string;

/** The search boxes the scheduled, availed and session lists share, as in the mock. */
export function workSearch(t: T, c: ServiceChoices, extra: SearchField[] = []): SearchField[] {
  return [
    { param: 'f_by', label: t('searchBy'), type: 'select', options: (['name', 'service', 'provider'] as const).map((k) => ({ value: k, label: t(`by.${k}`) })) },
    { param: 'q', label: t('searchValue'), type: 'text' },
    { param: 'f_for', label: t('forWhom'), type: 'select', options: [{ value: 'beneficiary', label: t('beneficiaries') }, { value: 'batch', label: t('batches') }] },
    { param: 'f_branch_id', label: t('branch'), type: 'select', options: c.branches.map((x) => ({ value: x.id, label: x.name })), advanced: true },
    { param: 'f_department_id', label: t('department'), type: 'select', options: c.departments.map((x) => ({ value: x.id, label: x.name })), advanced: true },
    { param: 'f_program_id', label: t('program'), type: 'select', options: c.programs.map((x) => ({ value: x.id, label: x.name })), advanced: true },
    { param: 'f_on_from', label: t('fromDate'), type: 'date', advanced: true },
    { param: 'f_on_to', label: t('toDate'), type: 'date', advanced: true },
    ...extra,
  ];
}

export const WORK_FILTERS = ['by', 'for', 'branch_id', 'department_id', 'service_id', 'provider_id', 'program_id', 'beneficiary_id', 'batch_id', 'type_id', 'status_id', 'on', 'cancelled', 'mine'];
