'use server';

import { getLocale, getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { action } from '@/lib/actions/action';
import { tableFile, type TableCell } from '@/lib/export/table';
import { showFlex } from '@/lib/forms/flex-values';
import type { Locale } from '@/lib/i18n/config';
import { letterhead } from '@/lib/org/letterhead';
import { parseListQuery } from '@/lib/views/filters';
import { EMPLOYEE_FILTERS, EMPLOYEE_SORTS, employeeChoices, listEmployees, type EmployeeRow } from './queries';

const asDate = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00Z`) : null);

/** The staff list as searched, with every field of the first form, as an Excel file. ID and bank numbers and salaries are never in it. */
export const exportEmployeesAction = action({ permission: 'hr.employee.view', schema: z.object({ query: z.string().max(2000) }) }, async ({ query }, ctx) => {
  const locale = (await getLocale()) as Locale;
  const [c, t, tw, head] = await Promise.all([employeeChoices(ctx.orgId, locale), getTranslations('hr.emp'), getTranslations('work'), letterhead(ctx.org)]);
  const q = parseListQuery(new URLSearchParams(query), { filters: EMPLOYEE_FILTERS, sorts: EMPLOYEE_SORTS });
  const rows: EmployeeRow[] = [];
  for (let page = 1; page <= 20; page++) {
    const part = await listEmployees(ctx.org, { ...q, page, size: 1000 });
    rows.push(...part.rows);
    if (part.rows.length < 1000) break;
  }
  const fields = c.form.sections.filter((s) => s.storage === 'main').flatMap((s) => s.fields).filter((f) => f.type !== 'file');
  const named = (list: { id: string; name: string }[], id: string | null) => list.find((x) => x.id === id)?.name ?? null;
  const cells = rows.map((e): TableCell[] => [
    e.code, c.lists.designation.find((x) => x.id === e.designation_id)?.label ?? null, named(c.departments, e.department_id), named(c.branches, e.branch_id), named(c.form.types, e.type_id),
    asDate(e.joined_on), asDate(e.left_on), c.lists.employee_status.find((x) => x.id === e.status_id)?.label ?? null,
    ...fields.map((f) => {
      const v = f.core ? (e as unknown as Record<string, unknown>)[f.core] : e.data[f.key];
      if (f.type === 'date') return asDate(v);
      if (f.type === 'number' || f.type === 'money') return typeof v === 'number' ? v : null;
      return showFlex(f, v, tw('yes'), tw('no')) || null;
    }),
  ]);
  return tableFile({ title: t('title'), fileName: 'employees', headers: [t('code'), t('designation'), t('department'), t('branch'), t('type'), t('joined'), t('leftOn'), t('status'), ...fields.map((f) => f.label)], rows: cells, format: 'xlsx', locale, ...head });
});
