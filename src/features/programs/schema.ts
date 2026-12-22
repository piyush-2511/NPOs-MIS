import { z } from 'zod';

const uuid = z.string().uuid('invalid');
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'dateInvalid');
const optText = (max: number) => z.string().trim().max(max, 'tooLong').optional().or(z.literal(''));

export const PROGRAM_STATUSES = ['draft', 'active', 'on_hold', 'completed', 'closed'] as const;
export const MILESTONE_INTERVALS = ['monthly', 'quarterly', 'half_yearly', 'annual'] as const;
export const TEAM_ROLES = ['coordinator', 'staff', 'volunteer', 'consultant'] as const;

export const programSchema = z
  .object({
    programId: uuid.optional(),
    code: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .pipe(z.string().regex(/^[A-Z0-9][A-Z0-9-]{1,19}$/, 'codeInvalid')),
    name: z.string().trim().min(2, 'nameShort').max(160, 'tooLong'),
    coordinatorMemberId: uuid.optional().or(z.literal('')),
    startDate: date.optional().or(z.literal('')),
    endDate: date.optional().or(z.literal('')),
    focusArea: z.string().regex(/^[a-z0-9][a-z0-9_]{0,59}$/).optional().or(z.literal('')),
    subFocus: optText(120),
    objectives: optText(4000),
    donorNames: optText(500),
    grantRef: optText(120),
    status: z.enum(PROGRAM_STATUSES).default('draft'),
    milestoneInterval: z.enum(MILESTONE_INTERVALS).default('quarterly'),
    branchIds: z.array(uuid).max(200).default([]),
    fcFunded: z.boolean().default(false),
  })
  .refine((v) => !v.startDate || !v.endDate || v.endDate >= v.startDate, { message: 'endBeforeStart', path: ['endDate'] });

export const teamMemberSchema = z.object({
  programId: uuid,
  memberId: uuid,
  role: z.enum(TEAM_ROLES),
  fromDate: date,
  alsoScope: z.boolean().default(true),
});
export const endTeamSchema = z.object({ teamId: uuid });
export const exportProgramsSchema = z.object({ format: z.enum(['csv', 'xlsx', 'pdf']), query: z.string().max(2000).default('') });
