'use server';

import { createElement } from 'react';
import { z } from 'zod';
import { getLocale, getTranslations } from 'next-intl/server';
import { action } from '@/lib/legacy/action';
import { ActionError } from '@/lib/actions/errors';
import { formatDate, formatNumber } from '@/lib/i18n/format';
import { renderPdf } from '@/lib/pdf/render';
import { ProgramReport } from '@/lib/pdf/templates/ProgramReport';
import { toXlsx } from '@/lib/export/xlsx';
import { breakdown, reportData } from './queries';

const schema = z
  .object({
    programId: z.string().uuid().optional().or(z.literal('')),
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'dateInvalid'),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'dateInvalid'),
    narrative: z.string().trim().max(4000, 'tooLong').optional().or(z.literal('')),
    format: z.enum(['pdf', 'xlsx']),
  })
  .refine((v) => v.to >= v.from, { message: 'endBeforeStart', path: ['to'] });

/** Program report as PDF (letterhead, people reached with breakdowns, services, activities) or Excel (the numbers). */
export const programReportAction = action(
  { permission: 'program.report.view', module: 'program', schema, allowReadOnly: true, audit: (i) => ({ action: 'program.report_generated', note: `${i.format} ${i.from}..${i.to}` }) },
  async (input, ctx) => {
    const locale = (await getLocale()) === 'hi' ? 'hi' : 'en';
    const t = await getTranslations('program');
    const programId = input.programId || null;
    let programLine = t('reports.allPrograms');
    if (programId) {
      const { data: p } = await ctx.supabase.from('programs').select('code, name, donor_names').eq('id', programId).maybeSingle();
      if (!p) throw new ActionError('notFound');
      programLine = [`${p.name} (${p.code})`, p.donor_names].filter(Boolean).join(' · ');
    }
    const d = await reportData(ctx.orgId, programId, input.from, input.to);
    const period = `${formatDate(input.from, locale)} – ${formatDate(input.to, locale)}`;
    const label = (dim: string, k: string) =>
      dim === 'sex' ? t(`sexes.${k}`) : dim === 'disability' ? (k === 'true' ? t('reports.withDisability') : t('reports.withoutDisability')) : dim === 'caste_category' ? t(`file.options.caste_category.${k === 'unknown' ? 'not_stated' : k}`) : k === 'unknown' ? t('reports.unknown') : k;
    const dims = ['sex', 'age_band', 'caste_category', 'disability'] as const;
    const breakdowns = dims.map((dim) => ({
      title: t(`reports.by.${dim}`),
      rows: breakdown(d.reach, dim).map((r) => ({ label: label(dim, r.key), value: formatNumber(r.n, locale), share: r.share })),
    }));
    const stamp = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    const title = t('reports.docTitle');
    if (input.format === 'xlsx') {
      const rows: (string | number)[][] = [
        [t('reports.peopleReached'), d.people],
        [t('reports.newRegistrations'), d.newRegistrations],
        [t('reports.activitiesHeld'), d.activities.length],
        [],
        ...breakdowns.flatMap((b) => [[b.title], ...b.rows.map((r) => [r.label, Number(r.value.replace(/\D/g, ''))]), []]),
        [t('services.service'), t('reports.people'), t('reports.times')],
        ...d.services.map((s) => [(locale === 'hi' && s.nameHi) || s.name, s.people, s.times]),
      ];
      const bytes = await toXlsx([title, period], rows, title);
      return { fileName: `program-report-${stamp}.xlsx`, mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', base64: Buffer.from(bytes).toString('base64') };
    }
    const bytes = await renderPdf(
      createElement(ProgramReport, {
        locale,
        letterhead: { orgName: ctx.org.organization.name },
        title,
        period,
        programLine,
        summary: [
          { label: t('reports.peopleReached'), value: formatNumber(d.people, locale) },
          { label: t('reports.newRegistrations'), value: formatNumber(d.newRegistrations, locale) },
          { label: t('reports.servicesGiven'), value: formatNumber(d.services.reduce((a, s) => a + s.times, 0), locale) },
          { label: t('reports.activitiesHeld'), value: formatNumber(d.activities.length, locale) },
        ],
        breakdowns,
        services: d.services.map((s) => ({ name: (locale === 'hi' && s.nameHi) || s.name, people: formatNumber(s.people, locale), times: formatNumber(s.times, locale) })),
        activities: d.activities.map((a) => ({ date: formatDate(a.date, locale), name: a.name, place: a.place?.split(' › ').slice(-2).join(' › ') ?? '—', participants: formatNumber(a.participants, locale) })),
        photos: [],
        narrative: input.narrative || undefined,
        generatedAt: new Date().toLocaleString(locale === 'hi' ? 'hi-IN' : 'en-IN', { timeZone: 'Asia/Kolkata' }),
        labels: {
          summary: t('reports.summary'),
          breakdowns: t('reports.breakdowns'),
          services: t('reports.services'),
          service: t('services.service'),
          people: t('reports.people'),
          times: t('reports.times'),
          activities: t('reports.activities'),
          date: t('activities.startDate'),
          activity: t('activities.name'),
          place: t('activities.place'),
          participants: t('reports.participants'),
          photos: t('reports.photos'),
          notes: t('reports.notes'),
          page: t('reports.page'),
        },
      }),
    );
    return { fileName: `program-report-${stamp}.pdf`, mime: 'application/pdf', base64: Buffer.from(bytes).toString('base64') };
  },
);
