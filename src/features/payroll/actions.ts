'use server';

import { getLocale, getTranslations } from 'next-intl/server';
import { revalidatePath } from 'next/cache';
import { serverEnv } from '@/config/env';
import { action, check, checkField, must, type ActionContext } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { hasPermission } from '@/lib/authz/permissions';
import { decryptSecret } from '@/lib/crypto/encrypt';
import { sendEmail } from '@/lib/email/send';
import { PayslipEmail, payslipSubject } from '@/lib/email/templates/Payslip';
import { tableFile, type TableCell } from '@/lib/export/table';
import type { Locale } from '@/lib/i18n/config';
import { formatMonth } from '@/lib/i18n/format';
import { notify, usersWho } from '@/lib/notify';
import { letterhead } from '@/lib/org/letterhead';
import { allRows } from '@/lib/supabase/all-rows';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { payslipFileName, payslipPdf, readPayslip } from './payslip';
import { getRun } from './queries';
import { adjustSchema, approveSchema, paySchema, prepareSchema, rateSchema, reopenSchema, runSchema } from './schema';

const done = () => {
  revalidatePath('/hr', 'layout');
  revalidatePath('/finance', 'layout');
  revalidatePath('/me');
};
/** The generated types do not say that this argument may be empty; the database accepts null. */
const orNull = (v: string | null) => v as string;
async function runOf(ctx: ActionContext, id: string) {
  const { month } = must(await ctx.supabase.from('payroll_runs').select('month').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle());
  const run = await getRun(ctx.orgId, month.slice(0, 7));
  if (!run) throw new ActionError('notFound');
  return run;
}

export const preparePayrollAction = action({ permission: 'hr.payroll', schema: prepareSchema }, async ({ month }, ctx) => {
  const res = await ctx.supabase.rpc('prepare_payroll', { p_org: ctx.orgId, p_month: month });
  check(res);
  done();
  return month.slice(0, 7);
});
/** Says who may approve that the draft is ready. */
export const askApprovalAction = action({ permission: 'hr.payroll', schema: runSchema }, async ({ id }, ctx) => {
  const { run } = await runOf(ctx, id);
  if (run.status !== 'draft') throw new ActionError('payrollLocked');
  await notify({ orgId: ctx.orgId, to: await usersWho(ctx.orgId, 'hr.payroll.approve'), from: ctx.user.id, key: 'payrollReady', values: { month: formatMonth(run.month.slice(0, 7)) }, link: `/hr/payroll/${run.month.slice(0, 7)}`, namespace: 'hr.notes' });
  return true;
});
export const adjustLineAction = action({ permission: 'hr.payroll', schema: adjustSchema }, async ({ id, addition, deduction, note }, ctx) => {
  checkField(await ctx.supabase.rpc('adjust_payroll', { p_line: id, p_addition: addition, p_deduction: deduction, p_note: orNull(note) }));
  done();
  return true;
});
export const approvePayrollAction = action({ permission: 'hr.payroll.approve', schema: approveSchema }, async ({ id, total }, ctx) => {
  check(await ctx.supabase.rpc('approve_payroll', { p_run: id, p_total: total }));
  done();
  return true;
});
export const reopenPayrollAction = action({ schema: reopenSchema }, async ({ id, reason, undo }, ctx) => {
  checkField(await ctx.supabase.rpc(undo ? 'undo_payroll_payment' : 'reopen_payroll', { p_run: id, p_reason: orNull(reason) }));
  done();
  return true;
});
export const payPayrollAction = action({ permission: 'hr.payroll.pay', schema: paySchema }, async ({ id, total, paid_on, source_id, reference }, ctx) => {
  checkField(await ctx.supabase.rpc('pay_payroll', { p_run: id, p_total: total, p_paid_on: paid_on, p_source: orNull(source_id), p_reference: orNull(reference) }));
  const { run, lines } = await runOf(ctx, id);
  const people = await allRows(supabaseAdmin().from('employees').select('id, member:organization_members!inner(user_id)').eq('organization_id', ctx.orgId).order('id'));
  const paid = new Set(lines.map((l) => l.employee_id));
  await notify({ orgId: ctx.orgId, to: people.filter((p) => paid.has(p.id)).map((p) => p.member.user_id), from: ctx.user.id, key: 'payslipReady', values: { month: formatMonth(run.month.slice(0, 7)) }, link: '/me', namespace: 'hr.notes' });
  done();
  return true;
});

const BATCH = 15;
/** Sends payslips that were not sent yet, a few at a time, so one click never runs too long. The page asks again until none is left. */
export const emailPayslipsAction = action({ permission: 'hr.payroll', schema: runSchema }, async ({ id }, ctx) => {
  const { run, lines } = await runOf(ctx, id);
  if (run.status !== 'paid') throw new ActionError('payrollNotPaid');
  const [emails, details] = await Promise.all([
    allRows(ctx.supabase.from('employees').select('id, email').eq('organization_id', ctx.orgId).not('email', 'is', null).order('id')), ctx.supabase.from('organization_details').select('email').eq('organization_id', ctx.orgId).single()]);
  if (details.error) throw details.error;
  const to = new Map(emails.map((e) => [e.id, e.email!]));
  const open = lines.filter((l) => !l.sent_at && to.has(l.employee_id));
  const lang = (await getLocale()) === 'hi' ? 'hi' : 'en';
  const month = run.month.slice(0, 7);
  const org = ctx.org.organization.name;
  const address = /<([^>]+)>/.exec(serverEnv().EMAIL_FROM)?.[1] ?? serverEnv().EMAIL_FROM;
  let sent = 0;
  let failed = 0;
  for (const l of open.slice(0, BATCH)) {
    const slip = await readPayslip(l.id);
    const mail = slip && (await sendEmail({
      to: to.get(l.employee_id)!, from: `"${org.replace(/["\\<>\r\n]/g, ' ').trim()}" <${address}>`, replyTo: details.data.email ?? undefined, subject: payslipSubject(lang, org, formatMonth(month, lang)),
      react: PayslipEmail({ locale: lang, org, name: l.facts.name, month: formatMonth(month, lang) }), attachments: [{ filename: payslipFileName(l.facts.code, month), content: await payslipPdf(slip, lang) }],
    }));
    if (!mail || !mail.sent) { failed++; continue; }
    // Written at once: if a later one fails, nobody gets the same payslip twice.
    check(await ctx.supabase.rpc('payslips_sent', { p_lines: [l.id] }));
    sent++;
  }
  done();
  return { sent, failed, left: open.length - sent - failed, noEmail: lines.filter((l) => !to.has(l.employee_id)).length };
});

/** Every column of the payroll, for the accountant: wages, both shares of PF and ESI, taxes. */
export const exportPayrollAction = action({ schema: runSchema }, async ({ id }, ctx) => {
  const locale = (await getLocale()) as Locale;
  const [{ run, lines }, t, head] = await Promise.all([runOf(ctx, id), getTranslations('hr.roll'), letterhead(ctx.org)]);
  const month = run.month.slice(0, 7);
  return tableFile({
    title: `${t('title')}, ${formatMonth(month, locale)}`, fileName: `payroll-${month}`, format: 'xlsx', locale, ...head,
    headers: [t('code'), t('employee'), t('designation'), t('uan'), t('esiNo'), t('days'), t('unpaidDays'), t('basic'), t('hra'), t('other'), t('gross'), t('addition'), t('deduction'), t('pfWages'), t('pf'), t('pfEmployer'), t('esiWages'), t('esi'), t('esiEmployer'), t('pt'), t('tds'), t('net'), t('note')],
    rows: lines.map((l): TableCell[] => [l.facts.code, l.facts.name, l.facts.designation, l.facts.uan, l.facts.esi_number, l.days, Number(l.unpaid_days), ...[l.basic, l.hra, l.other_allowance, l.gross, l.addition, l.deduction, l.pf_wages, l.pf, l.pf_employer, l.esi_wages, l.esi, l.esi_employer, l.professional_tax, l.tds, l.net].map(Number), l.adjust_note]),
  });
});

/** Names, full account numbers and amounts for the bank. Only for those who record payments and may see bank details. */
export const exportBankListAction = action({ permission: 'hr.payroll.pay', schema: runSchema }, async ({ id }, ctx) => {
  if (!hasPermission(ctx.permissions, 'hr.employee.private')) throw new ActionError('forbidden');
  const locale = (await getLocale()) as Locale;
  const { run, lines } = await runOf(ctx, id);
  if (run.status === 'draft') throw new ActionError('payrollNotApproved');
  const [banks, t, head] = await Promise.all([
    allRows(ctx.supabase.from('employee_private').select('employee_id, account_holder, account_encrypted, bank_name, ifsc').eq('organization_id', ctx.orgId).order('employee_id')), getTranslations('hr.roll'), letterhead(ctx.org)]);
  const by = new Map(banks.map((b) => [b.employee_id, b]));
  const month = run.month.slice(0, 7);
  const rows = await Promise.all(lines.filter((l) => l.net > 0).map(async (l): Promise<TableCell[]> => {
    const b = by.get(l.employee_id);
    return [l.facts.code, l.facts.name, b?.account_holder ?? null, b?.account_encrypted ? await decryptSecret(b.account_encrypted) : t('noBank'), b?.ifsc ?? null, b?.bank_name ?? null, Number(l.net)];
  }));
  return tableFile({ title: `${t('bankList')}, ${formatMonth(month, locale)}`, fileName: `salary-bank-list-${month}`, format: 'xlsx', locale, ...head, headers: [t('code'), t('employee'), t('holder'), t('account'), t('ifsc'), t('bank'), t('net')], rows });
});

export const saveRateAction = action({ permission: 'hr.setup', schema: rateSchema }, async ({ id, ...v }, ctx) => {
  const res = id ? await ctx.supabase.from('payroll_rates').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('payroll_rates').insert({ organization_id: ctx.orgId, ...v }).select('id').single();
  if (res.error?.code === '23505') throw new ActionError('invalid', undefined, { starts_on: 'payMonthTwice' });
  must(res);
  done();
  return true;
});
