'use server';

import { getLocale, getTranslations } from 'next-intl/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { action, check, must } from '@/lib/actions/action';
import { todayIST } from '@/lib/dates';
import { tableFile } from '@/lib/export/table';
import { date, id, optionalId } from '@/lib/forms/zod';
import { isMonth, MARKS, type Mark } from '@/lib/hr/calendar';
import type { Locale } from '@/lib/i18n/config';
import { formatMonth } from '@/lib/i18n/format';
import { letterhead } from '@/lib/org/letterhead';
import { register } from './queries';

export const saveAttendanceAction = action({ permission: 'hr.attendance', schema: z.object({ day: date, marks: z.record(id, z.enum(MARKS as [Mark, ...Mark[]]).or(z.literal(''))) }) }, async ({ day, marks }, ctx) => {
  const res = await ctx.supabase.rpc('save_attendance', { p_org: ctx.orgId, p_day: day, p_marks: marks });
  check(res);
  revalidatePath('/hr', 'layout');
  revalidatePath('/me');
  return must(res);
});

export const exportRegisterAction = action({ permission: 'hr.attendance', schema: z.object({ month: z.string().refine(isMonth, 'dateInvalid'), branch: optionalId }) }, async ({ month, branch }, ctx) => {
  const locale = (await getLocale()) as Locale;
  const [r, t, head] = await Promise.all([register(ctx.orgId, month, todayIST(), branch ?? undefined), getTranslations('hr.att'), letterhead(ctx.org)]);
  return tableFile({
    title: `${t('register')}, ${formatMonth(month, locale)}`, fileName: `attendance-${month}`, format: 'xlsx', locale, ...head,
    headers: [t('code'), t('employee'), ...r.days.map((d) => String(Number(d.slice(8)))), t('marks.present'), t('marks.late'), t('marks.half_day'), t('marks.absent'), t('onLeave'), t('unmarked')],
    rows: r.rows.map((p) => [p.code, p.name, ...p.cells.map((c) => t(`short.${c}`)), p.counts.present, p.counts.late, p.counts.half_day, p.counts.absent, p.counts.leave, p.counts.unmarked]),
  });
});
