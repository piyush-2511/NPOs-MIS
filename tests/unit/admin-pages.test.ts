import { describe, expect, it } from 'vitest';
import { menuFor, MODULES } from '@/config/modules';
import { flashUpdateSchema } from '@/features/flash-updates/schema';
import { branchSchema, organisationSchema } from '@/features/organisation/schema';
import { exampleNumber, financialYear, moved } from '@/features/parameters/rules';
import { fieldSchema, seriesSchema } from '@/features/parameters/schema';
import { todayInIndia } from '@/lib/i18n/format';
import { localName } from '@/lib/i18n/label';

const id = '11111111-1111-4111-8111-111111111111';
const firstError = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) => (r.success ? null : `${String(r.error!.issues[0]!.path[0])}:${r.error!.issues[0]!.message}`);

describe('menu', () => {
  it('shows only finished pages that the person may open', () => {
    expect(menuFor([]).map((m) => m.id)).toEqual(['home']);
    expect(menuFor(['admin.branches']).find((m) => m.id === 'admin')!.pages!.map((p) => p.id)).toEqual(['admin.branches', 'admin.departments']);
  });
  it('leaves flash updates out, because they open from the top bar', () => {
    const everything = menuFor(['*']).flatMap((m) => m.pages ?? []).map((p) => p.id);
    expect(everything).not.toContain('admin.flashUpdates');
    expect(everything).toContain('admin.parameters');
    expect(MODULES.flatMap((m) => m.pages ?? []).find((p) => p.id === 'admin.flashUpdates')?.built).toBe(true);
  });
});

describe('numbering', () => {
  it('uses the financial year of the NGO', () => {
    expect(financialYear('2026-12-20', 4)).toBe('2627');
    expect(financialYear('2026-03-31', 4)).toBe('2526');
    expect(financialYear('2026-01-01', 1)).toBe('2627');
    expect(financialYear('2099-12-01', 4)).toBe('9900');
  });
  it('shows how the next number looks', () => {
    expect(exampleNumber({ pattern: '{BRANCH}/{FY}/{N}', digits: 4, next: 7, branch: 'HO', fy: '2627' })).toBe('HO/2627/0007');
    expect(exampleNumber({ pattern: 'R{N}', digits: 2, next: 12345, branch: 'HO', fy: '2627' })).toBe('R12345');
  });
  it('refuses patterns that cannot work', () => {
    const base = { key: 'beneficiary', digits: '4', next_value: '1' };
    expect(firstError(seriesSchema.safeParse({ ...base, pattern: 'ben-{n}' }))).toBeNull();
    expect(firstError(seriesSchema.safeParse({ ...base, pattern: 'BEN' }))).toBe('pattern:patternInvalid');
    expect(firstError(seriesSchema.safeParse({ ...base, pattern: '{YEAR}{N}' }))).toBe('pattern:patternInvalid');
    expect(firstError(seriesSchema.safeParse({ ...base, pattern: '{N}', restart_yearly: 'on' }))).toBe('pattern:patternNeedsYear');
  });
});

describe('forms', () => {
  it('moves one row and stops at the ends', () => {
    expect(moved(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c']);
    expect(moved(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
    expect(moved(['a', 'b'], 1, 1)).toEqual(['a', 'b']);
  });
  it('needs a list for a dropdown field, and a name for a new list', () => {
    const base = { entity: 'beneficiary', section_id: id, label: 'Skill', types: [] };
    expect(firstError(fieldSchema.safeParse({ ...base, type: 'text' }))).toBeNull();
    expect(firstError(fieldSchema.safeParse({ ...base, type: 'choice', list_id: '' }))).toBe('list_id:required');
    expect(firstError(fieldSchema.safeParse({ ...base, type: 'choice', list_id: 'new', list_name: ' ' }))).toBe('list_name:required');
    expect(firstError(fieldSchema.safeParse({ ...base, type: 'number', min_value: '5', max_value: '1' }))).toBe('max_value:maxBelowMin');
    expect(fieldSchema.parse({ ...base, type: 'number', min_value: '', max_value: '10', required: 'on' })).toMatchObject({ min_value: null, max_value: 10, required: true, searchable: false });
  });
  it('checks branches, the NGO and flash updates', () => {
    expect(branchSchema.parse({ name: ' Barhi ', code: 'brh', reports_to: '', city: '' })).toMatchObject({ name: 'Barhi', code: 'BRH', reports_to: null, city: null });
    expect(firstError(branchSchema.safeParse({ name: 'Barhi', code: 'B R' }))).toBe('code:codeInvalid');
    const org = { name: 'Asha', short_name: 'A', financial_year_start_month: '4' };
    expect(organisationSchema.parse({ ...org, website: 'example.org', pan: 'abcde1234f' })).toMatchObject({ website: 'https://example.org', pan: 'ABCDE1234F', reg_80g_valid_until: null });
    expect(firstError(organisationSchema.safeParse({ ...org, pan: '12' }))).toBe('pan:panInvalid');
    expect(firstError(organisationSchema.safeParse({ ...org, website: 'javascript:alert(1)' }))).toBe('website:websiteInvalid');
    const update = { audience: 'organization', branch_id: '', department_id: '', name: 'Meeting', description: 'At 10', starts_on: '2026-12-20', ends_on: '2026-12-19' };
    expect(firstError(flashUpdateSchema.safeParse(update))).toBe('ends_on:endBeforeStart');
  });
  it('uses the Hindi name only in Hindi, and the date in India', () => {
    expect([localName('hi', 'School', 'विद्यालय'), localName('hi', 'School', null), localName('en', 'School', 'विद्यालय')]).toEqual(['विद्यालय', 'School', 'School']);
    expect(todayInIndia(new Date('2026-12-19T19:00:00Z'))).toBe('2026-12-20');
  });
});
