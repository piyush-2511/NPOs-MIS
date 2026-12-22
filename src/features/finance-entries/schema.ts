import { z } from 'zod';
import { amount, date, id, name, optionalId } from '@/lib/forms/zod';
import { todayInIndia } from '@/lib/i18n/format';
import { KINDS } from '@/features/finance-setup/schema';

export const STATUSES = ['pending', 'approved', 'rejected', 'exported'] as const;
const choice = id.or(z.literal('')).refine((v) => v, 'required');

export const entrySchema = z.object({
  id: id.optional(),
  kind: z.enum(KINDS, 'invalid'),
  entry_date: date.refine((d) => d <= todayInIndia(), 'dateFuture'),
  category_id: choice,
  source_id: choice,
  program_id: optionalId,
  party: name(2, 160),
  amount,
  narration: z.string().trim().min(3, 'required').max(600, 'nameLong'),
  file_id: optionalId,
});
/** `total` is what the reviewer saw. The database refuses if an entry was changed meanwhile. */
export const reviewSchema = z.object({
  ids: z.array(id).min(1, 'invalid').max(200, 'invalid'),
  total: z.number(),
  approve: z.boolean(),
  note: z.string().trim().max(500, 'nameLong').optional(),
}).refine((v) => v.approve || (v.note ?? '').length >= 5, { path: ['note'], message: 'noteNeeded' });
