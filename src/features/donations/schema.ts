import { z } from 'zod';
import { amount, amountOrZero, date, id, optional, optionalId, tick } from '@/lib/forms/zod';

/** ISO codes of the currencies a donation can come in. The rate to rupees is typed for each donation. */
export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'AUD', 'CAD', 'CHF', 'HKD', 'JPY', 'KWD', 'NPR', 'QAR', 'SAR', 'SGD'] as const;
const chosen = id.or(z.literal('')).refine((v) => v, 'required');
const optionalDate = z.union([z.literal('').transform(() => null), date]).nullish().transform((v) => v ?? null);

export const donationSchema = z.object({
  id: id.optional(),
  donor_id: chosen,
  donated_on: date,
  currency: z.enum(CURRENCIES),
  amount,
  exchange_rate: z.string().trim().transform((v) => v.replace(/,/g, '')).refine((v) => /^\d{1,6}(\.\d{1,6})?$/.test(v) && Number(v) > 0, 'numberInvalid').transform(Number),
  method_id: chosen,
  instrument_date: optionalDate,
  reference: optional(80),
  bank_details: optional(200),
  plan_id: chosen,
  purpose_id: optionalId,
  category_id: chosen,
  source_id: optionalId,
  program_id: optionalId,
  account_id: optionalId,
  tax_benefit: tick,
  status_id: z.union([id, z.literal('')]).optional(),
  remarks: optional(2000),
});

export const donationStatusSchema = z.object({ ids: z.array(id).min(1).max(200), status_id: chosen, on: optionalDate, reason: optional(500) });
export const receiptSchema = z.object({ kind: z.enum(['donation', 'in_kind']), id });
export const cancelReceiptSchema = z.object({ id, reason: z.string().trim().min(3, 'reasonNeeded').max(500, 'nameLong') });
export const sendReceiptSchema = z.object({ id, to: z.string().trim().max(254, 'emailInvalid').email('emailInvalid'), lang: z.enum(['en', 'hi']) });

export const fundSettingsSchema = z.object({
  general_category_id: optionalId, grant_category_id: optionalId, corpus_category_id: optionalId, bank_source_id: optionalId, cash_source_id: optionalId, foreign_source_id: optionalId,
  cash_limit: amountOrZero,
  tax_note: z.string().trim().min(1, 'required').max(1200, 'nameLong'), tax_note_hi: z.string().trim().min(1, 'required').max(1200, 'nameLong'),
  thanks_note: z.string().trim().max(600, 'nameLong'), thanks_note_hi: z.string().trim().max(600, 'nameLong'),
  signatory_name: optional(120), signatory_title: optional(120),
});
