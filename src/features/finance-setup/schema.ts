import { z } from 'zod';
import { amountOrZero, id, name, optionalId, signedAmount, tick } from '@/lib/forms/zod';

export const KINDS = ['expense', 'income'] as const;
export const VOUCHER_TYPES = ['payment_receipt', 'journal'] as const;
const active = z.enum(['active', 'hidden']).default('active').transform((v) => v === 'active');

export const categorySchema = z.object({
  id: id.optional(),
  kind: z.enum(KINDS, 'required'),
  label: name(2, 80),
  tally_ledger: name(1, 120),
  tally_group: name(1, 120),
  travel: tick,
  active,
});
export const sourceSchema = z.object({
  id: id.optional(),
  label: name(2, 80),
  tally_ledger: name(1, 120),
  tally_group: name(1, 120),
  voucher_type: z.enum(VOUCHER_TYPES, 'required'),
  active,
});
export const settingsSchema = z.object({
  claim_supervisor_id: optionalId,
  claim_admin_above: amountOrZero,
  bill_needed_above: amountOrZero,
  unusual_above: amountOrZero,
  tally_company: name(1, 160),
  voucher_prefix: z.string().trim().regex(/^[A-Za-z0-9-]{1,10}$/, 'prefixInvalid'),
  opening_balance: signedAmount,
});
