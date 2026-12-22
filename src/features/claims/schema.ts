import { z } from 'zod';
import { amount, date, id, name, optional, optionalId } from '@/lib/forms/zod';
import { todayInIndia } from '@/lib/i18n/format';

export const CLAIM_STATUSES = ['supervisor', 'approval', 'payment', 'returned', 'paid'] as const;
export const MAX_BILLS = 15;
const choice = id.or(z.literal('')).refine((v) => v, 'required');
const pastDate = date.refine((d) => d <= todayInIndia(), 'dateFuture');
const kilometres = z.union([z.string(), z.number()]).nullish().transform((v) => String(v ?? '').replace(/[,\s]/g, '')).refine((v) => /^(\d{1,6}(\.\d)?)?$/.test(v), 'numberInvalid').transform((v) => (v ? Number(v) : null));

export const billSchema = z.object({
  category_id: choice,
  bill_date: pastDate,
  paid_to: name(2, 160),
  amount,
  file_id: optionalId,
  travel_from: optional(120),
  travel_to: optional(120),
  travel_mode_id: optionalId,
  distance_km: kilometres,
});
export type BillValues = z.infer<typeof billSchema>;

/** The same rules as in the database, so the window can say what is missing before the claim is sent. */
export function billProblem(b: BillValues, rules: { travel: boolean; billAbove: number }): Record<string, string> | null {
  if (rules.travel && !b.travel_from) return { travel_from: 'claimTravel' };
  if (rules.travel && !b.travel_to) return { travel_to: 'claimTravel' };
  if (!b.file_id && b.amount > rules.billAbove) return { file_id: 'claimBillFile' };
  return null;
}

export const claimSchema = z.object({
  id: id.optional(),
  purpose: z.string().trim().min(3, 'required').max(200, 'nameLong'),
  program_id: optionalId,
  remarks: optional(1000),
  bills: z.array(billSchema).min(1, 'claimBills').max(MAX_BILLS, 'claimBills'),
});
export const approveSchema = z.object({ id, total: z.number() });
const note = z.string().trim().min(5, 'noteNeeded').max(500, 'nameLong');
export const returnSchema = z.object({ claim: id, bill: id.or(z.literal('')).refine((v) => v, 'required'), note });
export const paySchema = z.object({
  bills: z.array(id).min(1, 'payNothing').max(200, 'invalid'),
  total: z.number(),
  source_id: choice,
  paid_on: pastDate,
  reference: z.string().trim().min(1, 'required').max(60, 'nameLong'),
});
export const undoSchema = z.object({ claim: id, bill: id, reason: note });
