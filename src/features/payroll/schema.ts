import { z } from 'zod';
import { amountOrZero, date, id, optional, optionalId, tick } from '@/lib/forms/zod';
import { isMonth } from '@/lib/hr/calendar';

const percent = z.string().trim().regex(/^\d{1,3}(\.\d{1,2})?$/, 'numberInvalid').transform(Number).refine((n) => n <= 100, 'numberRange');
const month = z.string().refine(isMonth, 'dateInvalid').transform((v) => `${v}-01`);
export const prepareSchema = z.object({ month });
export const adjustSchema = z.object({ id, addition: amountOrZero, deduction: amountOrZero, note: optional(300) });
export const approveSchema = z.object({ id, total: z.number() });
export const reopenSchema = z.object({ id, reason: optional(500), undo: z.boolean() });
export const paySchema = z.object({ id, total: z.number(), paid_on: date, source_id: optionalId, reference: optional(60) });
export const runSchema = z.object({ id });
export const rateSchema = z.object({
  id: id.optional(), starts_on: month, pf_employee: percent, pf_employer: percent, pf_ceiling: amountOrZero, esi_employee: percent, esi_employer: percent, esi_limit: amountOrZero, other_counts: tick, excluded_max: percent,
});
