import { createHash } from 'node:crypto';

/**
 * Beneficiary duplicate checks and Aadhaar handling. Full Aadhaar is NEVER stored for beneficiaries: only the last
 * four digits and a salted hash (organisation id + number + server pepper), so the same person cannot be registered
 * twice in one NGO and the number cannot be recovered (legal-compliance.md).
 */

// Verhoeff checksum tables (Aadhaar's last digit).
const D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

export const cleanAadhaar = (v: string) => v.replace(/[\s-]/g, '');

/** 12 digits, not starting with 0 or 1, valid Verhoeff checksum. */
export function isValidAadhaar(v: string): boolean {
  const s = cleanAadhaar(v);
  if (!/^[2-9][0-9]{11}$/.test(s)) return false;
  let c = 0;
  const digits = s.split('').reverse().map(Number);
  for (let i = 0; i < digits.length; i++) c = D[c]![P[i % 8]![digits[i]!]!]!;
  return c === 0;
}

/** Salted hash used for the duplicate check. The pepper (AADHAAR_PEPPER) never leaves the server. */
export function aadhaarHash(orgId: string, aadhaar: string, pepper = process.env.AADHAAR_PEPPER ?? ''): string {
  return createHash('sha256').update(`${orgId}:${cleanAadhaar(aadhaar)}:${pepper}`).digest('hex');
}

export const aadhaarLast4 = (aadhaar: string) => cleanAadhaar(aadhaar).slice(-4);
export const maskAadhaar = (last4: string | null) => (last4 ? `XXXX XXXX ${last4}` : '—');

/** Indian mobile: 10 digits starting 6–9 (a leading +91 or 0 is removed). */
export function cleanPhone(v: string | null | undefined): string | null {
  if (!v) return null;
  const d = v.replace(/\D/g, '').replace(/^(91|0)(?=[6-9]\d{9}$)/, '');
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

export const normalizeName = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** Age in whole years on a date (IST calendar dates as YYYY-MM-DD). */
export function ageOn(dob: string, on: string): number {
  const [y1, m1, d1] = dob.split('-').map(Number) as [number, number, number];
  const [y2, m2, d2] = on.split('-').map(Number) as [number, number, number];
  return y2 - y1 - (m2 < m1 || (m2 === m1 && d2 < d1) ? 1 : 0);
}

export const isMinor = (dob: string | null | undefined, on: string) => !!dob && ageOn(dob, on) < 18;

/** When only the age is known, record 1 July of the birth year and mark the date as estimated. */
export function dobFromAge(age: number, on: string): string {
  const year = Number(on.slice(0, 4)) - age;
  return `${year}-07-01`;
}

export type DuplicateCandidate = { reason: 'aadhaar' | 'phone_name' | 'name_dob'; score: number; visible: boolean };

/** Registration rule: an Aadhaar match always blocks; other matches warn and need "register anyway". */
export function duplicateDecision(cands: DuplicateCandidate[]): 'block' | 'warn' | 'clear' {
  if (cands.some((c) => c.reason === 'aadhaar')) return 'block';
  return cands.length ? 'warn' : 'clear';
}
