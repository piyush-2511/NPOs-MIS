import { z } from 'zod';
import { USERNAME_RE } from '@/lib/auth/username';

/** Messages are text keys under `admin.errors`. */
const uuid = z.string().uuid('invalid');
const locale = z.enum(['en', 'hi']);

/** Set when the login is made for someone in the staff list. */
const employeeId = uuid.nullish().transform((v) => v ?? null);
const access = {
  roleId: z.string().uuid('roleRequired'),
  modules: z.array(z.string().max(40)).max(20),
  allBranches: z.boolean(),
  branchIds: z.array(uuid).max(500),
  mainBranchId: uuid.nullable(),
  departmentId: uuid.nullable(),
};

export const inviteSchema = z.object({ email: z.string().trim().toLowerCase().email('emailInvalid').max(254, 'emailInvalid'), locale, employeeId, ...access });
export const usernameStaffSchema = z.object({
  fullName: z.string().trim().min(2, 'nameShort').max(120, 'nameLong'),
  username: z.string().trim().toLowerCase().regex(USERNAME_RE, 'usernameInvalid'),
  locale,
  employeeId,
  ...access,
});
export const staffAccessSchema = z.object({ memberId: uuid, ...access });
export const staffStatusSchema = z.object({ memberId: uuid, status: z.enum(['active', 'inactive']) });
export const memberSchema = z.object({ memberId: uuid });
export const invitationSchema = z.object({ invitationId: uuid, locale: locale.default('en') });

export type AccessInput = Omit<z.infer<typeof staffAccessSchema>, 'memberId'>;
