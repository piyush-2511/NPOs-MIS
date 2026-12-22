import { describe, expect, it } from 'vitest';
import {
  aadhaarHash,
  aadhaarLast4,
  ageOn,
  cleanPhone,
  dobFromAge,
  duplicateDecision,
  isMinor,
  isValidAadhaar,
  maskAadhaar,
} from '@/lib/program/dedupe';
import { BENEFICIARY_CODE_RE, beneficiaryQrUrl, nextBeneficiaryCode } from '@/lib/program/beneficiary-id';

describe('Aadhaar', () => {
  it('checks the Verhoeff checksum and format', () => {
    expect(isValidAadhaar('2341 2341 2346')).toBe(true);
    expect(isValidAadhaar('2341 2341 2345')).toBe(false);
    expect(isValidAadhaar('1234 5678 9012')).toBe(false);
    expect(isValidAadhaar('2341-2341-234')).toBe(false);
  });
  it('hashes per organisation and keeps only the last four digits', () => {
    const a = aadhaarHash('org-1', '2341 2341 2346', 'pepper');
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(aadhaarHash('org-1', '234123412346', 'pepper')).toBe(a);
    expect(aadhaarHash('org-2', '234123412346', 'pepper')).not.toBe(a);
    expect(aadhaarLast4('2341 2341 2346')).toBe('2346');
    expect(maskAadhaar('2346')).toBe('XXXX XXXX 2346');
  });
});

describe('people', () => {
  it('cleans Indian mobile numbers', () => {
    expect(cleanPhone('+91 98765 43210')).toBe('9876543210');
    expect(cleanPhone('09876543210')).toBe('9876543210');
    expect(cleanPhone('12345')).toBeNull();
  });
  it('works out age, minors and estimated birth dates', () => {
    expect(ageOn('2014-03-02', '2026-03-01')).toBe(11);
    expect(ageOn('2014-03-02', '2026-03-02')).toBe(12);
    expect(isMinor('2010-01-01', '2026-10-25')).toBe(true);
    expect(isMinor('2008-10-25', '2026-10-25')).toBe(false);
    expect(dobFromAge(40, '2026-10-25')).toBe('1986-07-01');
  });
  it('blocks Aadhaar duplicates and warns on the rest', () => {
    expect(duplicateDecision([{ reason: 'aadhaar', score: 1, visible: false }])).toBe('block');
    expect(duplicateDecision([{ reason: 'name_dob', score: 0.7, visible: true }])).toBe('warn');
    expect(duplicateDecision([])).toBe('clear');
  });
});

describe('beneficiary IDs', () => {
  it('come from the number series', async () => {
    const calls: unknown[] = [];
    const db = { rpc: async (_: 'next_number', args: unknown) => (calls.push(args), { data: 'BEN-000042', error: null }) };
    expect(await nextBeneficiaryCode(db, 'org')).toBe('BEN-000042');
    expect(calls[0]).toMatchObject({ p_series: 'beneficiary', p_prefix: 'BEN-', p_pad: 6 });
    expect(BENEFICIARY_CODE_RE.test('BEN-000042')).toBe(true);
    expect(beneficiaryQrUrl('https://app.theimpactos.in/', 'abc')).toBe('https://app.theimpactos.in/program/beneficiaries/abc');
  });
});
