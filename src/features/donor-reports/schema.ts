import { z } from 'zod';
import { amountOrZero, date, optionalId } from '@/lib/forms/zod';

export const DONOR_REPORTS = { donors: ['registrations', 'contacts', 'above'], donations: ['donations', 'byPlan', 'goods', 'use'], tax: ['receipts', 'statement'] } as const;
export type DonorReport = (typeof DONOR_REPORTS)[keyof typeof DONOR_REPORTS][number];
const keys = Object.values(DONOR_REPORTS).flat() as [DonorReport, ...DonorReport[]];
export const donorReportSchema = z.object({ report: z.enum(keys), from: date, to: date, type_id: optionalId, above: amountOrZero, format: z.enum(['xlsx', 'pdf']) })
  .refine((v) => v.to >= v.from, { path: ['to'], message: 'endBeforeStart' });
