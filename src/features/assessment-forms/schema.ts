import { z } from 'zod';
import { date, id, name, optional } from '@/lib/forms/zod';

export const templateSchema = z.object({
  id: id.optional(),
  name: name(2, 120),
  applies_to: z.enum(['beneficiary', 'batch', 'volunteer']),
  description: optional(1000),
  active: z.boolean(),
});
export const versionSchema = z.object({ id });

export const questionSchema = z.object({
  id: id.optional(),
  template_id: id,
  label: name(2, 300),
  label_hi: optional(300),
  kind: z.enum(['text', 'number', 'date', 'yes_no', 'rating', 'choice']),
  list_id: z.union([z.literal('').transform(() => null), id]).nullish().transform((v) => v ?? null),
  required: z.boolean(),
  sort: z.coerce.number().int('numberInvalid').min(0, 'numberInvalid').max(10000, 'numberInvalid'),
  active: z.boolean(),
}).refine((v) => (v.kind === 'choice') === !!v.list_id, { path: ['list_id'], message: 'required' });

/** One filled-in form. Answers are by question id; the server checks them against the questions. */
export const assessmentSchema = z.object({
  id: id.optional(),
  template_id: id.optional(),
  for: z.enum(['beneficiary', 'batch', 'volunteer']).optional(),
  who: id.optional(),
  assessed_on: date,
  note: optional(2000),
  answers: z.record(z.string().uuid(), z.union([z.string().max(2000), z.number(), z.boolean(), z.null()])),
});
