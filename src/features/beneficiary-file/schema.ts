import { z } from 'zod';
import { date, id, optional, optionalId } from '@/lib/forms/zod';

/** Answers of the admin's fields, as the browser sends them. They are checked against the form on the server. */
export const flexInput = z.record(z.string().max(80), z.union([z.string().max(5000), z.array(z.string().max(200)).max(100), z.boolean()]));
const optionalDate = z.union([z.literal('').transform(() => null), date]).nullish().transform((v) => v ?? null);

export const beneficiarySchema = z.object({
  id: id.optional(),
  type_id: id.or(z.literal('')).refine((v) => v, 'required'),
  values: flexInput,
  status_on: optionalDate,
  status_reason: optional(1000),
});

export const entrySchema = z.object({ beneficiary_id: id, section_id: id, entry_id: id.optional(), values: flexInput });
export const deleteEntrySchema = z.object({ id });
export const moveSchema = z.object({ id, branch_id: id.or(z.literal('')).refine((v) => v, 'required'), on: date, reason: optional(500) });
export const trashSchema = z.object({ id, trash: z.boolean() });
export const joinProgramSchema = z.object({ beneficiary_id: id, program_id: id.or(z.literal('')).refine((v) => v, 'required'), joined_on: date, note: optional(500) });
export const leaveProgramSchema = z.object({ id, left_on: date });
export const findSchema = z.object({ q: z.string().max(100) });

export const bankSchema = z.object({
  beneficiary_id: id,
  account_holder: z.string().trim().min(2, 'nameShort').max(120, 'nameLong'),
  joint_holder: optional(120),
  /** Left empty when changing other details: the saved number is kept. */
  account_number: z.string().trim().transform((v) => v.replace(/\s/g, '')).refine((v) => v === '' || /^\d{6,20}$/.test(v), 'accountInvalid'),
  bank_name: z.string().trim().min(2, 'nameShort').max(120, 'nameLong'),
  branch_name: optional(120),
  ifsc: optional(11).transform((v) => v?.toUpperCase() ?? null).refine((v) => !v || /^[A-Z]{4}0[A-Z0-9]{6}$/.test(v), 'ifscInvalid'),
  account_type: z.enum(['savings', 'current']).or(z.literal('').transform(() => null)).nullish().transform((v) => v ?? null),
  remarks: optional(500),
});

export const consentSchema = z.object({
  beneficiary_id: id,
  purpose: z.enum(['keep_details', 'use_photos']),
  given_on: date,
  given_by: z.string().trim().min(1, 'required').max(160, 'nameLong'),
  relationship: optional(80),
  method: z.enum(['signed', 'thumbprint', 'verbal', 'online']),
  file_id: optionalId,
});
export const withdrawConsentSchema = z.object({ id, withdrawn_on: date, withdrawn_reason: z.string().trim().min(2, 'reasonNeeded').max(500, 'nameLong') });
