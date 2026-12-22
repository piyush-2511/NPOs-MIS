import { z } from 'zod';
import { amountOrZero, date, id, name, optional, wholeOrEmpty } from '@/lib/forms/zod';

export const programSchema = z
  .object({
    id: id.optional(),
    name: name(2, 160),
    theme_id: id.or(z.literal('')).refine((v) => v, 'required'),
    funder: optional(),
    /** Left out when the person may not see donors, so a chosen donor stays. */
    donor_id: z.union([z.literal('').transform(() => null), id]).nullish(),
    branch_id: id.or(z.literal('')).refine((v) => v, 'required'),
    manager_id: id.or(z.literal('')).refine((v) => v, 'required'),
    status_id: id.or(z.literal('')).refine((v) => v, 'required'),
    starts_on: date,
    ends_on: z.union([z.literal('').transform(() => null), date]).nullish().transform((v) => v ?? null),
    sanctioned_amount: amountOrZero,
    target_beneficiaries: wholeOrEmpty,
    description: optional(4000),
  })
  .refine((v) => !v.ends_on || v.ends_on >= v.starts_on, { path: ['ends_on'], message: 'endBeforeStart' });
