import { z } from 'zod';
import { amount, date, id, optional } from '@/lib/forms/zod';

const chosen = id.or(z.literal('')).refine((v) => v, 'required');
export const inKindSchema = z.object({ id: id.optional(), donor_id: chosen, donated_on: date, item_id: chosen, quantity: amount, unit_id: chosen, description: optional(500), value_inr: amount, remarks: optional(2000) });
export const cancelGiftSchema = z.object({ id, reason: z.string().trim().min(3, 'reasonNeeded').max(500, 'nameLong') });
