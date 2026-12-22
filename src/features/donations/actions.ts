'use server';

import { revalidatePath } from 'next/cache';
import { action, check, checkField, must } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { serverEnv } from '@/config/env';
import { sendEmail } from '@/lib/email/send';
import { ReceiptEmail, receiptSubject } from '@/lib/email/templates/ReceiptEmail';
import { rupees } from '@/lib/finance/money';
import { formatDate } from '@/lib/i18n/format';
import type { ReceiptFacts } from '@/lib/pdf/templates/DonationReceipt';
import { readReceipt, receiptFileName, receiptPdf } from './receipt';
import { cancelReceiptSchema, donationSchema, donationStatusSchema, fundSettingsSchema, receiptSchema, sendReceiptSchema } from './schema';

// A donation also changes Finance and the pages of the donor.
const done = () => revalidatePath('/', 'layout');

export const saveDonationAction = action({ permission: 'fundraising.donation.add', schema: donationSchema }, async ({ id, donor_id, status_id, ...values }, ctx) => {
  const row = { ...values, exchange_rate: values.currency === 'INR' ? 1 : values.exchange_rate };
  if (id) {
    const res = await ctx.supabase.from('donations').update(row).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle();
    checkField(res);
    done();
    return must(res).id;
  }
  if (!status_id) throw new ActionError('invalid', undefined, { status_id: 'required' });
  const res = await ctx.supabase.from('donations').insert({ organization_id: ctx.orgId, donor_id, status_id, ...row }).select('id').single();
  checkField(res);
  done();
  return must(res).id;
});

/** One or many donations at once. When the money turns out not to be there, its receipt is cancelled as well. */
export const setDonationStatusAction = action({ permission: 'fundraising.donation.status', schema: donationStatusSchema }, async (v, ctx) => {
  const n = must(await ctx.supabase.rpc('set_donation_status', { p_org: ctx.orgId, p_ids: v.ids, p_status: v.status_id, p_on: v.on ?? undefined, p_reason: v.reason ?? undefined }));
  done();
  return n;
});

export const issueReceiptAction = action({ permission: 'fundraising.receipt', schema: receiptSchema }, async ({ kind, id }, ctx) => {
  const receipt = must(kind === 'donation' ? await ctx.supabase.rpc('issue_receipt', { p_donation: id }) : await ctx.supabase.rpc('issue_in_kind_receipt', { p_gift: id }));
  done();
  return receipt;
});

export const cancelReceiptAction = action({ permission: 'fundraising.receipt', schema: cancelReceiptSchema }, async ({ id, reason }, ctx) => {
  check(await ctx.supabase.rpc('cancel_receipt', { p_receipt: id, p_reason: reason }));
  done();
  return true;
});

/** Sends the PDF to the donor, in the NGO's name. Answers go to the NGO's own email address. */
export const sendReceiptAction = action({ permission: 'fundraising.receipt', schema: sendReceiptSchema }, async ({ id, to, lang }, ctx) => {
  const receipt = await readReceipt(id);
  if (!receipt || receipt.organization_id !== ctx.orgId) throw new ActionError('notFound');
  if (receipt.cancelled_at) throw new ActionError('receiptCancelled');
  const { org, donor } = receipt.details as unknown as ReceiptFacts;
  const [pdf, details] = await Promise.all([receiptPdf(receipt, lang, true), ctx.supabase.from('organization_details').select('email').eq('organization_id', ctx.orgId).single()]);
  if (details.error) throw details.error;
  const address = /<([^>]+)>/.exec(serverEnv().EMAIL_FROM)?.[1] ?? serverEnv().EMAIL_FROM;
  const sent = await sendEmail({
    to, from: `"${org.name.replace(/["\\<>\r\n]/g, ' ').trim()}" <${address}>`, replyTo: details.data.email ?? undefined, subject: receiptSubject(lang, org.name, receipt.number),
    react: ReceiptEmail({ locale: lang, org: org.name, name: donor.name, amount: rupees(Number(receipt.amount), lang), date: formatDate(receipt.gift_on, lang), number: receipt.number, goods: receipt.series === 'receipt_in_kind' }),
    attachments: [{ filename: receiptFileName(receipt.number), content: pdf }],
  });
  if (!sent.sent) throw new ActionError('receiptNotSent');
  check(await ctx.supabase.rpc('receipt_sent', { p_receipt: id, p_to: to }));
  done();
  return true;
});

export const saveFundSettingsAction = action({ permission: 'fundraising.setup', schema: fundSettingsSchema }, async (v, ctx) => {
  must(await ctx.supabase.from('fundraising_settings').update(v).eq('organization_id', ctx.orgId).select('organization_id').maybeSingle());
  done();
  return true;
});
