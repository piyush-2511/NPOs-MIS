import { z } from 'zod';
import { date, optionalId } from '@/lib/forms/zod';

export const REPORTS = {
  beneficiary: ['registrations', 'availedByBeneficiary'],
  services: ['scheduled', 'availed', 'departmentMonth'],
  batch: ['batches'],
  other: ['camps', 'external', 'goalSheets', 'placements'],
} as const;
export type ReportKey = (typeof REPORTS)[keyof typeof REPORTS][number];
const keys = Object.values(REPORTS).flat() as [ReportKey, ...ReportKey[]];

export const reportSchema = z.object({ report: z.enum(keys), from: date, to: date, branch_id: optionalId, format: z.enum(['xlsx', 'pdf']) })
  .refine((v) => v.to >= v.from, { path: ['to'], message: 'endBeforeStart' });
