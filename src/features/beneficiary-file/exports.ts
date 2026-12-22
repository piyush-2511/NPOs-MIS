'use server';

import { getLocale, getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { action } from '@/lib/actions/action';
import { tableFile, type TableCell } from '@/lib/export/table';
import { showFlex } from '@/lib/forms/flex-values';
import type { Locale } from '@/lib/i18n/config';
import { letterhead } from '@/lib/org/letterhead';
import { parseListQuery } from '@/lib/views/filters';
import { BENEFICIARY_FILTERS, BENEFICIARY_SORTS, beneficiaryChoices, listBeneficiaries, type BeneficiaryRow } from './queries';

const asDate = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00Z`) : null);

/** The list as it is searched, with every field of the first form, as an Excel file. */
export const exportBeneficiariesAction = action(
  { permission: 'program.report.view', schema: z.object({ query: z.string().max(2000) }) },
  async ({ query }, ctx) => {
    const locale = (await getLocale()) as Locale;
    const [choices, t, tc, head] = await Promise.all([beneficiaryChoices(ctx.org, locale), getTranslations('work.ben'), getTranslations('work'), letterhead(ctx.org)]);
    const q = parseListQuery(new URLSearchParams(query), { filters: BENEFICIARY_FILTERS, sorts: BENEFICIARY_SORTS });
    const rows: BeneficiaryRow[] = [];
    for (let page = 1; page <= 20; page++) {
      const part = await listBeneficiaries(ctx.org, { ...q, page, size: 1000 });
      rows.push(...part.rows);
      if (part.rows.length < 1000) break;
    }
    const fields = choices.form.sections.filter((s) => s.storage === 'main').flatMap((s) => s.fields).filter((f) => !f.core || ['phone', 'manager_id'].includes(f.core));
    const headers = [t('fileNo'), t('name'), t('type'), t('branch'), t('status'), t('registered'), ...fields.map((f) => f.label)];
    const cells = rows.map((b): TableCell[] => [
      b.file_no, b.name, choices.form.types.find((x) => x.id === b.type_id)?.name ?? '', choices.branches.find((x) => x.id === b.branch_id)?.name ?? '',
      choices.statuses.find((x) => x.id === b.status_id)?.label ?? '', asDate(b.registered_on),
      ...fields.map((f) => {
        const v = f.core ? (b as unknown as Record<string, unknown>)[f.core] : b.data[f.key];
        if (f.type === 'date') return asDate(v);
        if (f.type === 'number' || f.type === 'money') return typeof v === 'number' ? v : null;
        return showFlex(f, v, tc('yes'), tc('no')) || null;
      }),
    ]);
    return tableFile({ title: t('title'), fileName: 'beneficiaries', headers, rows: cells, format: 'xlsx', locale, ...head });
  },
);
