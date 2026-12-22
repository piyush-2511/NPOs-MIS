'use server';

import { revalidatePath } from 'next/cache';
import { getLocale, getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { action, check, must } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { pdfFile, printedAmount } from '@/lib/export/table';
import { openableFile } from '@/lib/files/access';
import { amountInWords, rupees } from '@/lib/finance/money';
import { id } from '@/lib/forms/zod';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatDateNumeric } from '@/lib/i18n/format';
import { letterhead } from '@/lib/org/letterhead';
import { storageOf } from '@/lib/storage';
import { claimNews } from './news';
import { getClaim } from './queries';
import { approveSchema, claimSchema, paySchema, returnSchema, undoSchema } from './schema';

const refresh = () => revalidatePath('/', 'layout');

// Claiming needs no permission: the database asks only for an active person in an NGO that uses Finance.
export const submitClaimAction = action({ schema: claimSchema }, async (v, ctx) => {
  const claim = must(await ctx.supabase.rpc('submit_claim', {
    p_org: ctx.orgId, p_claim: (v.id ?? null) as string, p_purpose: v.purpose, p_program: v.program_id as string, p_remarks: v.remarks as string, p_bills: v.bills,
  }));
  await claimNews(ctx, claim, 'moved');
  refresh();
  return claim;
});

export const approveClaimAction = action({ schema: approveSchema }, async (v, ctx) => {
  const next = must(await ctx.supabase.rpc('approve_claim', { p_claim: v.id, p_total: v.total }));
  await claimNews(ctx, v.id, 'moved');
  refresh();
  return next;
});

export const returnClaimAction = action({ schema: returnSchema }, async (v, ctx) => {
  check(await ctx.supabase.rpc('return_claim', { p_bill: v.bill, p_note: v.note }));
  await claimNews(ctx, v.claim, 'returned', v.note);
  refresh();
  return null;
});

export const payClaimBillsAction = action({ permission: 'finance.claim.pay', schema: paySchema }, async (v, ctx) => {
  const claims = must(await ctx.supabase.from('expense_claim_bills').select('claim_id').eq('organization_id', ctx.orgId).in('id', v.bills));
  const paid = must(await ctx.supabase.rpc('pay_claim_bills', {
    p_org: ctx.orgId, p_bills: v.bills, p_total: v.total, p_source: v.source_id, p_paid_on: v.paid_on, p_reference: v.reference,
  }));
  await Promise.all([...new Set(claims.map((c) => c.claim_id))].map((c) => claimNews(ctx, c, 'paid')));
  refresh();
  return paid;
});

export const undoPaymentAction = action({ permission: 'finance.claim.pay', schema: undoSchema }, async (v, ctx) => {
  check(await ctx.supabase.rpc('undo_claim_payment', { p_bill: v.bill, p_reason: v.reason }));
  refresh();
  return null;
});

/** The claim on paper: every bill in a table, the total in words, places to sign, and the photos of the bills. */
export const claimPdfAction = action({ schema: z.object({ id }) }, async ({ id: claimId }, ctx) => {
  const locale = (await getLocale()) as Locale;
  const [c, t, head] = await Promise.all([getClaim(ctx.org, claimId, locale), getTranslations('finance.claims'), letterhead(ctx.org)]);
  if (!c) throw new ActionError('notFound');
  const files = await Promise.all(c.bills.map(async (b) => {
    const file = b.file_id ? await openableFile(b.file_id) : null;
    const format = file?.mime === 'image/jpeg' ? ('jpg' as const) : file?.mime === 'image/png' ? ('png' as const) : null;
    const data = file && format ? await (await storageOf(file.storage_key)).get(file.storage_key) : null;
    return { bill: b, picture: data && format ? { title: t('pdf.billTitle', { n: b.position, name: b.paid_to, amount: rupees(b.amount, locale) }), data, format } : null };
  }));
  const separate = files.filter((f) => f.bill.file_id && !f.picture).map((f) => f.bill.position);
  const by = (step: string) => { const s = c.steps.findLast((x) => x.step === step); return s ? t('pdf.byOn', { name: s.by ?? '—', date: formatDate(s.at, locale) }) : null; };
  return pdfFile(c.number.replace(/[^\w-]+/g, '-'), {
    title: t('pdf.title', { number: c.number }), locale, ...head,
    details: [
      [t('claimedBy'), c.person], [t('date'), formatDate(c.submitted_on, locale)], [t('purpose'), c.purpose], [t('program'), c.program ?? t('noProgram')],
      [t('remarks'), c.remarks], [t('status'), t(`statuses.${c.status}`)],
      [t('pdf.supervisor'), by('supervisor_approved')], [t('pdf.admin'), by('admin_approved')],
    ],
    tables: [{
      headers: [t('pdf.no'), t('billDate'), t('category'), t('paidTo'), t('journey'), t('pdf.paid'), t('pdf.amount')], widths: [0.4, 1, 1.5, 1.6, 1.9, 1.5, 1], numbers: [6],
      rows: c.bills.map((b) => [
        String(b.position), formatDateNumeric(b.bill_date), b.category, b.paid_to,
        [b.travel_from && t('fromTo', { from: b.travel_from, to: b.travel_to ?? '' }), b.travelMode, b.distance_km && t('km', { n: b.distance_km })].filter(Boolean).join(', '),
        b.paid_on ? [formatDateNumeric(b.paid_on), b.reference].filter(Boolean).join(', ') : '', printedAmount(b.amount),
      ]),
      total: ['', '', t('total'), '', '', '', printedAmount(c.total)],
    }],
    notes: [amountInWords(c.total), ...(separate.length ? [t('pdf.separate', { bills: separate.join(', ') })] : [])],
    signatures: [t('claimedBy'), t('pdf.approvedBy'), t('pdf.paidBy')],
    pictures: files.flatMap((f) => (f.picture ? [f.picture] : [])),
  });
});
