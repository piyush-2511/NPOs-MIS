import { z } from 'zod';
import { address, date, id, name, optional, optionalId } from '@/lib/forms/zod';

const emptyDate = z.union([z.literal('').transform(() => null), date]).nullish().transform((v) => v ?? null);

export const organisationSchema = z.object({
  name: name(2, 160),
  short_name: name(1, 40),
  head_name: optional(120),
  financial_year_start_month: z.coerce.number().int().min(1, 'invalid').max(12, 'invalid'),
  pan: optional(10).transform((v) => v?.toUpperCase() ?? null).refine((v) => !v || /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(v), 'panInvalid'),
  reg_80g_number: optional(60),
  reg_80g_valid_until: emptyDate,
  reg_80g_details: optional(1000),
  fcra_details: optional(1000),
  mission: optional(2000),
  about: optional(4000),
  ...address,
  website: optional(200).transform((v) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v))
    .refine((v) => !v || /^https?:\/\/[^\s/.]+\.[^\s]+$/i.test(v), 'websiteInvalid'),
});
export const branchSchema = z.object({
  id: id.optional(),
  name: name(2, 120),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,10}$/, 'codeInvalid'),
  reports_to: optionalId,
  ...address,
});
export const departmentSchema = z.object({ id: id.optional(), name: name(2, 80) });
export const statusSchema = z.object({ id, active: z.boolean() });
