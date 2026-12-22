import { z } from 'zod';
import { chosen, date, id, name, optionalDate, optionalEmail, optionalId, phone, tick } from '@/lib/forms/zod';

export const rowSchema = z.object({ id });
export const boardMemberSchema = z.object({
  id: id.optional(), name: name(2, 120), role_id: chosen, email: optionalEmail, phone, starts_on: date, ends_on: optionalDate, is_signatory: tick, photo_file_id: optionalId,
  pan: z.string().trim().transform((v) => v.replace(/\s/g, '').toUpperCase()).refine((v) => v === '' || /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(v), 'panInvalid'),
  aadhaar_last4: z.string().trim().refine((v) => v === '' || /^\d{4}$/.test(v), 'last4Invalid').transform((v) => v || null),
}).refine((v) => !v.ends_on || v.ends_on >= v.starts_on, { path: ['ends_on'], message: 'endBeforeStart' });
const percent = z.string().trim().refine((v) => /^\d{1,3}$/.test(v) && Number(v) >= 1 && Number(v) <= 100, 'percentInvalid').transform(Number);
export const settingsSchema = z.object({
  board_quorum_percent: percent, general_quorum_percent: percent, min_present: z.string().trim().refine((v) => /^\d{1,2}$/.test(v) && Number(v) >= 1 && Number(v) <= 50, 'numberInvalid').transform(Number), fee_category_id: optionalId,
});
