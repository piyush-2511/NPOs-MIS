import { z } from 'zod';
import { date, id, name, optional, optionalId, tick } from '@/lib/forms/zod';

const chosen = id.or(z.literal('')).refine((v) => v, 'required');
/** `donor_ids` has one donor, or many for a letter that went to all of them. */
export const engagementSchema = z.object({
  id: id.optional(), donor_id: z.array(id).min(1, 'required').max(500), member_id: chosen, engaged_on: date, type_id: chosen, medium_id: chosen, plan_id: optionalId, subject: name(2, 200),
  direction: z.enum(['to_donor', 'from_donor']), led_to_donation: tick, description: optional(4000), remarks: optional(2000),
});
