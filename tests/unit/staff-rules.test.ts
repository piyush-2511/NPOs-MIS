import { describe, expect, it } from 'vitest';
import { coversRole, modulesOfRole } from '@/features/staff/rules';
import { staffAccessSchema } from '@/features/staff/schema';

const full = { fullAccess: true, permissions: [] };
const office = { fullAccess: false, permissions: ['admin.users', 'program.beneficiary.view'] };

describe('who may give or manage a role', () => {
  it('a full-access admin covers every role', () => {
    expect(coversRole(full, full)).toBe(true);
    expect(coversRole(full, office)).toBe(true);
  });
  it('others cover only roles within their own access', () => {
    expect(coversRole(office, { fullAccess: false, permissions: ['program.beneficiary.view'] })).toBe(true);
    expect(coversRole(office, { fullAccess: false, permissions: ['admin.audit'] })).toBe(false);
    expect(coversRole(office, full)).toBe(false);
  });
});

it('finds the modules a role works in', () => {
  expect(modulesOfRole([...office.permissions, 'program.beneficiary.add'])).toEqual(['admin', 'program']);
});

it('asks for a role', () => {
  const r = staffAccessSchema.safeParse({ memberId: crypto.randomUUID(), roleId: '', modules: [], allBranches: false, branchIds: [], mainBranchId: null, departmentId: null });
  expect(r.error?.issues[0]?.message).toBe('roleRequired');
});
