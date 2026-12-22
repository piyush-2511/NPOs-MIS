import { describe, expect, it } from 'vitest';
import { isClosedPage } from '@/config/modules';
import { suggestShortName, setupOrgSchema } from '@/features/auth/schema';
import { effectivePermissions } from '@/lib/authz/effective';

const catalogue = [
  { key: 'admin.users', module: 'admin' },
  { key: 'program.beneficiary.view', module: 'program' },
  { key: 'program.beneficiary.add', module: 'program' },
];
const base = { fullAccess: false, rolePermissions: ['program.beneficiary.view'], personModules: ['program'], orgModules: ['admin', 'program'], catalogue };

describe('effectivePermissions', () => {
  it('gives only what the role has, inside the modules the person has', () => {
    expect(effectivePermissions(base)).toEqual(['program.beneficiary.view']);
    expect(effectivePermissions({ ...base, personModules: [] })).toEqual([]);
    expect(effectivePermissions({ ...base, rolePermissions: ['admin.users'] })).toEqual([]);
  });
  it('gives a full-access admin everything, but only in modules the NGO has', () => {
    expect(effectivePermissions({ ...base, fullAccess: true, personModules: [], rolePermissions: [] })).toHaveLength(3);
    expect(effectivePermissions({ ...base, fullAccess: true, orgModules: ['admin'] })).toEqual(['admin.users']);
  });
});

describe('organisation set-up', () => {
  it('suggests a short name', () => {
    expect(suggestShortName('Ambedkar Foundation')).toBe('AF');
    expect(suggestShortName('Society for the Care of Children')).toBe('SCC');
    expect(suggestShortName('Goonj')).toBe('Goonj');
    expect(suggestShortName('  ')).toBe('');
  });
  it('uses the same web address rule as the database', () => {
    const slug = (s: string) => setupOrgSchema.safeParse({ name: 'Test', shortName: 'T', slug: s, state: 'Bihar', locale: 'en' }).success;
    expect([slug('af'), slug('abc'), slug('a'.repeat(41)), slug('-abc')]).toEqual([false, true, false, false]);
  });
});

describe('isClosedPage', () => {
  it('closes old module pages and leaves the rest open', () => {
    expect(['/program/beneficiaries', '/admin/billing', '/media/gallery/x'].map(isClosedPage)).toEqual([true, true, true]);
    expect(['/', '/home', '/admin/users', '/no-access', '/account', '/setup-org', '/programme'].map(isClosedPage)).toEqual([false, false, false, false, false, false, false]);
  });
});
