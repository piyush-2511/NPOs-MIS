import { z } from 'zod';
import { amount, amountOrZero, chosen, date, id, name, optional, optionalEmail, optionalId, phone, tick } from '@/lib/forms/zod';

export const memberSchema = z.object({
  id: id.optional(), name: name(2, 120), type_id: chosen, email: optionalEmail, phone, joined_on: date, fee: z.preprocess((v) => (typeof v === 'string' && !v.trim() ? '0' : v), amountOrZero), governing_body: tick, active: tick, remarks: optional(1000),
});
export const feeSchema = z.object({ member_id: id, year_start: date, amount, paid_on: date, source_id: optionalId, reference: optional(60) });
export const paymentSchema = z.object({ id });
export const memberSearchSchema = z.object({ query: z.string().max(2000) });
