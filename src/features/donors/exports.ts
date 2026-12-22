'use server';

import { getLocale, getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { action } from '@/lib/actions/action';
import { hasPermission } from '@/lib/authz/permissions';
import { tableFile, type TableCell } from '@/lib/export/table';
import { showFlex } from '@/lib/forms/flex-values';
import type { Locale } from '@/lib/i18n/config';
import { letterhead } from '@/lib/org/letterhead';
import { parseListQuery } from '@/lib/views/filters';
import { DONOR_FILTERS, DONOR_SORTS, donorChoices, listDonors, type DonorRow } from './queries';

const asDate = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00Z`) : null);

/** The donors as searched, with every field of the first form, as an Excel file. PANs are never in it. */
export const exportDonorsAction = action({ permission: 'fundraising.report.view', schema: z.object({ query: z.string().max(2000) }) }, async ({ query }, ctx) => {
  const locale = (await getLocale()) as Locale;
  const [{ form }, t, tw, head] = await Promise.all([donorChoices(ctx.orgId, locale), getTranslations('fund.donor'), getTranslations('work'), letterhead(ctx.org)]);
  const q = parseListQuery(new URLSearchParams(query), { filters: DONOR_FILTERS, sorts: DONOR_SORTS });
  const rows: DonorRow[] = [];
  for (let page = 1; page <= 20; page++) {
    const part = await listDonors(ctx.org, { ...q, page, size: 1000 }, hasPermission(ctx.permissions, 'fundraising.donor.private'));
    rows.push(...part.rows);
    if (part.rows.length < 1000) break;
  }
  const fields = form.sections.filter((s) => s.storage === 'main').flatMap((s) => s.fields);
  const cells = rows.map((d): TableCell[] => [d.file_no, form.types.find((x) => x.id === d.type_id)?.name ?? '', ...fields.map((f) => {
    const v = f.core ? (d as unknown as Record<string, unknown>)[f.core] : d.data[f.key];
    if (f.type === 'date') return asDate(v);
    if (f.type === 'number' || f.type === 'money') return typeof v === 'number' ? v : null;
    return showFlex(f, v, tw('yes'), tw('no')) || null;
  })]);
  return tableFile({ title: t('title'), fileName: 'donors', headers: [t('fileNo'), t('type'), ...fields.map((f) => f.label)], rows: cells, format: 'xlsx', locale, ...head });
});
