import { z } from 'zod';
import { amount, amountOrZero, date, id, name, optional, optionalId, tick } from '@/lib/forms/zod';

const chosen = id.or(z.literal('')).refine((v) => v, 'required');
const optionalDate = z.union([z.literal('').transform(() => null), date]).nullish().transform((v) => v ?? null);
export const flexInput = z.record(z.string().max(80), z.union([z.string().max(5000), z.array(z.string().max(200)).max(100), z.boolean()]));
export const PAY_BASIS = ['payroll', 'honorary', 'unpaid'] as const;

const job = {
  type_id: chosen, designation_id: chosen, department_id: chosen, branch_id: chosen, joined_on: date, probation_ends_on: optionalDate, pay_basis: z.enum(PAY_BASIS), reports_to: optionalId, fcra_funded: tick,
};
const afterJoining = (v: { joined_on: string; probation_ends_on: string | null }) => !v.probation_ends_on || v.probation_ends_on >= v.joined_on;
export const jobSchema = z.object({ id, ...job }).refine(afterJoining, { path: ['probation_ends_on'], message: 'endBeforeStart' });
/** Quick Add, or a change of the details: the job and the admin's own fields. `status_id` is empty only during an induction. */
export const employeeSchema = z.object({ id: id.optional(), ...job, status_id: chosen, left_on: optionalDate, left_reason: optional(500), values: flexInput })
  .refine(afterJoining, { path: ['probation_ends_on'], message: 'endBeforeStart' }).refine((v) => !v.left_on || v.left_on >= v.joined_on, { path: ['left_on'], message: 'endBeforeStart' });
/** The fields of one or more sections of the main form, for the first steps of the induction. */
export const personSchema = z.object({ id, sections: z.array(id).min(1).max(20), values: flexInput, step: z.number().int().min(1).max(2), done: z.boolean() });

export const entrySchema = z.object({ employee_id: id, section_id: id, entry_id: id.optional(), values: flexInput });
export const rowSchema = z.object({ id });

/** Numbers left empty are kept. The bank details are saved together or not at all. */
export const privateSchema = z.object({
  employee_id: id,
  pan: z.string().trim().transform((v) => v.replace(/\s/g, '').toUpperCase()).refine((v) => v === '' || /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(v), 'panInvalid'),
  aadhaar_last4: optional(4).refine((v) => !v || /^\d{4}$/.test(v), 'last4Invalid'),
  uan: optional(20).refine((v) => !v || /^\d{12}$/.test(v), 'uanInvalid'),
  esi_number: optional(20).refine((v) => !v || /^\d{10,17}$/.test(v), 'numberInvalid'),
  bank_name: optional(120), account_holder: optional(120),
  account_number: z.string().trim().transform((v) => v.replace(/\s/g, '')).refine((v) => v === '' || /^\d{6,20}$/.test(v), 'accountInvalid'),
  ifsc: optional(11).transform((v) => v?.toUpperCase() ?? null).refine((v) => !v || /^[A-Z]{4}0[A-Z0-9]{6}$/.test(v), 'ifscInvalid'),
});
export const paySchema = z.object({
  id: id.optional(), employee_id: id, starts_on: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'dateInvalid').transform((v) => `${v}-01`),
  basic: amount, hra: amountOrZero, other_allowance: amountOrZero, pf_member: tick, pf_above_ceiling: tick, esi_member: tick, professional_tax: amountOrZero, tds: amountOrZero,
});
export const loginSchema = z.object({ id, member_id: optionalId });
export const startSchema = z.object({ name: name(2, 120), type_id: chosen, branch_id: chosen, joined_on: date });
export const stepSchema = z.object({ id, step: z.number().int().min(1).max(9), done: z.boolean() });
export const policiesSchema = z.object({ id, policies: z.array(id).max(50) });
