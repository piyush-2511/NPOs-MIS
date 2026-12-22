import { z } from 'zod';
import { chosen, date, id, name, optional, optionalDate, optionalId, tick } from '@/lib/forms/zod';

export const APPLIES_TO = ['everyone', 'staff', 'board', 'volunteers'] as const;
export const policySchema = z.object({
  id: id.optional(), title: name(2, 160), category_id: chosen, version: name(1, 20), approved_on: optionalDate, approved_by: optionalId, review_on: date, applies_to: z.enum(APPLIES_TO), summary: optional(5000), collect_declarations: tick, active: tick, file_id: optionalId,
}).transform((v) => ({ ...v, collect_declarations: v.collect_declarations && v.applies_to !== 'volunteers' })).refine((v) => !v.approved_on || v.review_on >= v.approved_on, { path: ['review_on'], message: 'endBeforeStart' });
export const declarationsSchema = z.object({ id, board: z.array(id).max(500), on: date });
export const policyRowSchema = z.object({ id });
export const acceptSchema = z.object({ id, version: z.string().min(1).max(20) });
