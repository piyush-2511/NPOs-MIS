import { z } from 'zod';
import { date, id, name, optional } from '@/lib/forms/zod';

/** A number that may stay empty, with at most two decimals. */
const figure = z.union([z.string(), z.number(), z.null()]).transform((v) => (v === null ? '' : String(v).replace(/[,\s]/g, '')))
  .refine((v) => v === '' || /^-?\d{1,11}(\.\d{1,2})?$/.test(v), 'numberInvalid').transform((v) => (v === '' ? null : Number(v)));

export const goalSchema = z.object({
  id: id.optional(),
  goal: name(2, 500),
  measure: optional(60),
  baseline: figure,
  target: figure,
  achieved: figure,
});

export const goalSheetSchema = z.object({
  id: id.optional(),
  beneficiary_id: id.optional(),
  name: name(2, 160),
  starts_on: date,
  ends_on: date,
  owner_id: id.or(z.literal('')).refine((v) => v, 'required'),
  status_id: id.or(z.literal('')).refine((v) => v, 'required'),
  remarks: optional(2000),
  goals: z.array(goalSchema).min(1, 'goalNeeded').max(50),
}).refine((v) => v.ends_on >= v.starts_on, { path: ['ends_on'], message: 'endBeforeStart' })
  .refine((v) => v.id || v.beneficiary_id, { path: ['who'], message: 'required' });
