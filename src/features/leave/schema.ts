import { z } from 'zod';
import { date, id, name, optional, optionalId, tick } from '@/lib/forms/zod';

const chosen = id.or(z.literal('')).refine((v) => v, 'required');
export const HOLIDAY_KINDS = ['national', 'festival', 'optional'] as const;
export const holidaySchema = z.object({ id: id.optional(), name: name(2, 120), name_hi: optional(120), day: date, kind: z.enum(HOLIDAY_KINDS), branch_id: optionalId });
export const leaveTypeSchema = z.object({
  id: id.optional(), name: name(2, 80), name_hi: optional(80), paid: tick, counts_every_day: tick, active: tick,
  days_per_year: z.string().trim().refine((v) => v === '' || (/^\d{1,3}(\.5|\.0)?$/.test(v) && Number(v) > 0 && Number(v) <= 366), 'daysInvalid').transform((v) => (v ? Number(v) : null)),
});
export const leaveSchema = z.object({ id: id.optional(), employee_id: chosen, type_id: chosen, starts_on: date, ends_on: z.string().optional(), half_day: tick, reason: optional(1000) })
  // Half a day has one date only.
  .transform((v) => ({ ...v, ends_on: v.half_day ? v.starts_on : v.ends_on || v.starts_on }))
  .refine((v) => /^\d{4}-\d{2}-\d{2}$/.test(v.ends_on), { path: ['ends_on'], message: 'dateInvalid' }).refine((v) => v.ends_on >= v.starts_on, { path: ['ends_on'], message: 'endBeforeStart' });
export const decideSchema = z.object({ id, approve: z.boolean(), note: optional(500) });
export const noteSchema = z.object({ id, note: optional(500) });
export const hrSettingsSchema = z.object({ weekly_off: z.array(z.number().int().min(1).max(7)).max(6, 'weeklyOffAll'), half_day_unpaid: tick, salary_category_id: optionalId });
