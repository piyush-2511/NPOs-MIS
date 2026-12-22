import { z } from 'zod';
import { date, id, name, optional, optionalId } from '@/lib/forms/zod';

const optionalDate = z.union([z.literal('').transform(() => null), date]).nullish().transform((v) => v ?? null);

export const batchSchema = z.object({
  id: id.optional(),
  name: name(2, 120),
  branch_id: id.or(z.literal('')).refine((v) => v, 'required'),
  program_id: optionalId,
  formed_on: date,
  description: optional(2000),
  /** Up to three, the first is the main co-ordinator. */
  coordinators: z.array(optionalId).max(3).transform((l) => l.filter((x): x is string => !!x)),
}).refine((v) => new Set(v.coordinators).size === v.coordinators.length, { path: ['coordinators'], message: 'coordinatorTwice' });

export const closeSchema = z.object({ id, closed_on: optionalDate, close_note: optional(1000) });
export const addMemberSchema = z.object({ batch_id: id, who: id.or(z.literal('')).refine((v) => v, 'required'), joined_on: date });
export const memberSchema = z.object({ id, joined_on: date, left_on: optionalDate, outcome: optional(500) })
  .refine((v) => !v.left_on || v.left_on >= v.joined_on, { path: ['left_on'], message: 'endBeforeStart' });
export const removeMemberSchema = z.object({ id });
