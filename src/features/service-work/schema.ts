import { z } from 'zod';
import { amountOrZero, date, id, name, optional, optionalEmail, optionalId, tick } from '@/lib/forms/zod';

const required = id.or(z.literal('')).refine((v) => v, 'required');
const optionalDate = z.union([z.literal('').transform(() => null), date]).nullish().transform((v) => v ?? null);
const mobile = optional(20).refine((v) => !v || /^\+?[0-9][0-9 ()-]{5,19}$/.test(v), 'phoneInvalid');

export const catalogueSchema = z.object({
  id: id.optional(),
  code: name(1, 20),
  name: name(2, 120),
  type_id: required,
  department_id: required,
  group_type: z.enum(['individual', 'group', 'both']),
  external: tick,
  charges: amountOrZero,
  cost: amountOrZero,
  effort: optional(120),
  description: optional(2000),
  outcome: optional(500),
  active: tick,
});

export const providerSchema = z.object({
  id: id.optional(),
  code: name(1, 20),
  name: name(2, 120),
  type_id: optionalId,
  member_id: optionalId,
  availability: z.enum(['full_time', 'part_time', 'on_call']).or(z.literal('').transform(() => null)).nullish().transform((v) => v ?? null),
  weekdays: z.array(z.coerce.number().int().min(1).max(7)).max(7),
  email: optionalEmail,
  mobile,
  phone: mobile,
  address: optional(500),
  active: tick,
});

/** Who the service is for: one beneficiary or one batch. */
const forWhom = z.object({ for: z.enum(['beneficiary', 'batch']), who: id });

const workFields = {
  service_id: required,
  provider_id: optionalId,
  branch_id: required,
  department_id: optionalId,
  program_id: optionalId,
  external: tick,
  charges: amountOrZero,
  cost: amountOrZero,
  contribution: amountOrZero,
  effort: optional(120),
  recommendation: optional(1000),
  remarks: optional(1000),
};

export const scheduleSchema = forWhom.extend({ id: id.optional(), ...workFields, scheduled_on: date, ends_on: optionalDate })
  .refine((v) => !v.ends_on || v.ends_on >= v.scheduled_on, { path: ['ends_on'], message: 'endBeforeStart' });
export const cancelSchema = z.object({ id, cancel_reason: z.string().trim().min(2, 'reasonNeeded').max(500, 'nameLong') });

export const deliverySchema = z.object({
  id: id.optional(),
  schedule_id: id.optional(),
  for: z.enum(['beneficiary', 'batch']).optional(),
  who: id.optional(),
  ...workFields,
  provider_id: required,
  starts_on: date,
  ends_on: date,
  receipt_no: optional(40),
  outcome: optional(500),
  outcome_note: optional(2000),
}).refine((v) => v.ends_on >= v.starts_on, { path: ['ends_on'], message: 'endBeforeStart' })
  .refine((v) => v.id || v.schedule_id || (v.for && v.who), { path: ['who'], message: 'required' });

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'timeInvalid');
export const sessionSchema = forWhom.partial().extend({
  id: id.optional(),
  service_id: required,
  session_on: date,
  starts_at: time,
  ends_at: time,
  type_id: required,
  provider_id: required,
  status_id: required,
  remarks: optional(1000),
}).refine((v) => v.ends_at > v.starts_at, { path: ['ends_at'], message: 'endBeforeStart' })
  .refine((v) => v.id || (v.for && v.who), { path: ['who'], message: 'required' });
export const sessionStatusSchema = z.object({ ids: z.array(id).min(1, 'required').max(200), status_id: required });
