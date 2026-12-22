import { z } from 'zod';
import { date, id, optionalDate, optionalId } from '@/lib/forms/zod';

const votes = z.string().trim().refine((v) => /^\d{0,5}$/.test(v), 'numberInvalid').transform((v) => Number(v || 0));
const follow = { follow_up_by: optionalId, follow_up_due: optionalDate };
export const resolutionSchema = z.object({
  id: id.optional(), resolution_text: z.string().trim().min(5, 'whatShort').max(5000, 'nameLong'), decided_on: date, meeting_id: optionalId, proposed_by: optionalId, seconded_by: optionalId, votes_for: votes, votes_against: votes, abstained: votes, ...follow,
});
export const followSchema = z.object({ id, ...follow, follow_up_done_on: optionalDate });
export const resolutionRowSchema = z.object({ id });
export const resolutionSearchSchema = z.object({ query: z.string().max(2000) });
