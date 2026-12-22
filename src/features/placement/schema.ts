import { z } from 'zod';
import { date, id, name, optional, optionalId, pinCode, tick } from '@/lib/forms/zod';

const required = id.or(z.literal('')).refine((v) => v, 'required');
const phone = z.string().trim().refine((v) => /^\+?[0-9][0-9 ()-]{5,19}$/.test(v), 'phoneInvalid');
const optionalPhone = optional(20).refine((v) => !v || /^\+?[0-9][0-9 ()-]{5,19}$/.test(v), 'phoneInvalid');
const email = z.string().trim().email('emailInvalid').max(254, 'emailInvalid');
const optionalDate = z.union([z.literal('').transform(() => null), date]).nullish().transform((v) => v ?? null);
const website = optional(200).refine((v) => !v || /^https?:\/\/[^\s]+\.[^\s]+$/.test(v), 'websiteInvalid');

export const recruiterSchema = z.object({
  id: id.optional(),
  name: name(2, 160), code: name(1, 20), contact_name: name(2, 120), designation: optional(120), phone: optionalPhone, email,
  address_1: optional(160), address_2: optional(160), city: optional(80), district: optional(80), state: optional(80), pin_code: pinCode,
  sector_id: required, stage_id: required, website, last_contact_on: optionalDate, active: tick,
});

export const opportunitySchema = z.object({
  id: id.optional(),
  name: name(2, 160), code: name(1, 20), recruiter_id: required, status_id: required, coordinator_id: required,
  spoc_name: name(2, 120), spoc_email: email, spoc_phone: phone, sector_id: required, role: name(2, 120), description: optional(4000),
  positions: z.coerce.number({ message: 'numberInvalid' }).int('numberInvalid').min(1, 'numberInvalid').max(100000, 'numberInvalid'),
  location: name(2, 160), valid_till: date, interview_location: optional(200), starts_on: date, pay: optional(120), remarks: optional(2000),
  min_education_id: optionalId, gender_id: optionalId, disability: optional(120), needs_motorcycle: tick,
  min_age: z.string().trim().refine((v) => !v || (/^\d{1,3}$/.test(v) && +v >= 14 && +v <= 100), 'numberInvalid').transform((v) => (v ? Number(v) : null)),
  min_experience: z.string().trim().refine((v) => !v || (/^\d{1,2}(\.\d)?$/.test(v) && +v <= 60), 'numberInvalid').transform((v) => (v ? Number(v) : null)),
});

export const skillSchema = z.object({ opportunity_id: id, skill_type_id: required, skill_id: required, level_id: required });
export const removeSkillSchema = z.object({ id });

export const candidateSchema = z.object({
  id: id.optional(), opportunity_id: id, who: id.optional(), selection_id: required, offer_id: optionalId, placed_on: optionalDate,
  salary: z.string().trim().transform((v) => v.replace(/[,\s₹]/g, '')).refine((v) => !v || /^\d{1,11}(\.\d{1,2})?$/.test(v), 'amountInvalid').transform((v) => (v ? Number(v) : null)),
  note: optional(1000),
}).refine((v) => v.id || v.who, { path: ['who'], message: 'required' });

