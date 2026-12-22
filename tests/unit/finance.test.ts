import { describe, expect, it } from 'vitest';
import { isClosedPage, menuFor } from '@/config/modules';
import { claimRights } from '@/features/claims/rights';
import { billProblem, billSchema, claimSchema, paySchema } from '@/features/claims/schema';
import { entrySchema, reviewSchema } from '@/features/finance-entries/schema';
import { settingsSchema } from '@/features/finance-setup/schema';
import { programSchema } from '@/features/program-list/schema';
import { fromPgError } from '@/lib/actions/errors';
import { niceMax } from '@/lib/finance/axis';
import { amountInWords, sumMoney, usedPercent } from '@/lib/finance/money';
import { ledgerClashes, ledgersOf, ledgersXml, toVoucher, vouchersXml, xmlBytes, xmlText, type TallyEntry } from '@/lib/finance/tally';
import { yearLabel, yearStart } from '@/lib/finance/year';
import { toWorkbook } from '@/lib/export/xlsx';
import { looksLike } from '@/lib/files/signature';
import { todayInIndia } from '@/lib/i18n/format';

const id = '11111111-1111-4111-8111-111111111111';
/** The first message of each field, as the forms show it. */
const errors = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) => Object.fromEntries((r.error?.issues ?? []).map((i) => [i.path.join('.'), i.message] as const).reverse());

describe('finance menu', () => {
  it('shows each person only what their role allows', () => {
    const pages = (p: string[]) => menuFor(p).find((m) => m.id === 'finance')?.pages?.map((x) => x.id) ?? [];
    expect(pages([])).toEqual([]);
    expect(pages(['finance.view'])).toEqual(['finance.dashboard', 'finance.entries', 'finance.claims', 'finance.budgets', 'finance.reports']);
    expect(pages(['*'])).toHaveLength(10);
  });
  it('opens the finished pages and keeps the old ones closed', () => {
    expect(isClosedPage('/finance/tally')).toBe(false);
    expect(isClosedPage('/claims/new')).toBe(false);
    expect(isClosedPage('/program/programs/1/edit')).toBe(false);
    expect(isClosedPage('/program/beneficiaries/1/profile')).toBe(false);
    expect(isClosedPage('/program/placement/opportunities/new')).toBe(false);
    expect(isClosedPage('/program/follow-ups')).toBe(true);
    expect(isClosedPage('/program/milestones')).toBe(true);
  });
});

describe('money', () => {
  it('adds without rounding mistakes', () => {
    expect(sumMoney([0.1, 0.2])).toBe(0.3);
    expect(sumMoney(Array.from({ length: 1000 }, () => 1.15))).toBe(1150);
    expect(sumMoney([100.1, -100.1])).toBe(0);
  });
  it('writes amounts in words the Indian way', () => {
    expect(amountInWords(125050.5)).toBe('Rupees One Lakh Twenty Five Thousand Fifty and Fifty Paise Only');
    expect(amountInWords(0)).toBe('Rupees Zero Only');
    expect(amountInWords(120000000)).toBe('Rupees Twelve Crore Only');
    expect(amountInWords(919)).toBe('Rupees Nine Hundred Nineteen Only');
  });
  it('knows how much of a budget is used', () => {
    expect(usedPercent(80, 100)).toBe(80);
    expect(usedPercent(5, 0)).toBeNull();
  });
  it('finds the financial year', () => {
    expect(yearStart('2026-12-20', 4)).toBe('2026-04-01');
    expect(yearStart('2026-03-31', 4)).toBe('2025-04-01');
    expect(yearLabel('2026-04-01')).toBe('2026-27');
    expect(yearLabel('2099-04-01')).toBe('2099-00');
    expect(yearLabel(yearStart('2026-01-01', 1))).toBe('2026');
  });
  it('ends a chart at a round number', () => {
    expect([0, 1, 99000, 100000, 101000].map(niceMax)).toEqual([4000, 1, 100000, 100000, 200000]);
  });
});

describe('finance forms', () => {
  const entry = { kind: 'expense', entry_date: '2026-04-05', category_id: id, source_id: id, program_id: '', party: 'Sharma Stores', amount: '1,25,000.50', narration: 'Chairs', file_id: undefined };
  it('reads amounts with commas and empties', () => {
    expect(entrySchema.parse(entry)).toMatchObject({ amount: 125000.5, program_id: null, file_id: null });
  });
  it('says what is wrong with an entry', () => {
    expect(errors(entrySchema.safeParse({ ...entry, amount: '0', entry_date: '2999-01-01', category_id: '' }))).toMatchObject({ amount: 'amountZero', entry_date: 'dateFuture', category_id: 'required' });
    for (const amount of ['12.345', 'abc', '-5', '1e5']) expect(errors(entrySchema.safeParse({ ...entry, amount }))).toEqual({ amount: 'amountInvalid' });
    expect(errors(entrySchema.safeParse({ ...entry, amount: '' }))).toMatchObject({ amount: 'required' });
  });
  it('needs a note to reject, not to approve', () => {
    expect(reviewSchema.safeParse({ ids: [id], total: 5, approve: true }).success).toBe(true);
    expect(errors(reviewSchema.safeParse({ ids: [id], total: 5, approve: false, note: 'no' }))).toEqual({ note: 'noteNeeded' });
  });
  it('checks settings and program dates', () => {
    const s = { claim_supervisor_id: '', claim_admin_above: '5000', bill_needed_above: '500', unusual_above: '50000', tally_company: 'X', voucher_prefix: 'AF', opening_balance: '-100.50' };
    expect(settingsSchema.parse(s)).toMatchObject({ claim_supervisor_id: null, opening_balance: -100.5 });
    expect(errors(settingsSchema.safeParse({ ...s, voucher_prefix: 'A/F' }))).toEqual({ voucher_prefix: 'prefixInvalid' });
    const p = { name: 'Wells', theme_id: id, branch_id: id, manager_id: id, status_id: id, starts_on: '2026-05-01', ends_on: '2026-04-01', sanctioned_amount: '0', target_beneficiaries: '' };
    expect(errors(programSchema.safeParse(p))).toEqual({ ends_on: 'endBeforeStart' });
    expect(programSchema.parse({ ...p, ends_on: '' })).toMatchObject({ ends_on: null, target_beneficiaries: null, sanctioned_amount: 0 });
  });
});

describe('claims', () => {
  const bill = { category_id: id, bill_date: todayInIndia(), paid_to: 'Bus stand', amount: '120', travel_from: '', travel_to: '', travel_mode_id: '', distance_km: '' };
  it('reads a bill twice: in the window and again on the server', () => {
    const once = billSchema.parse(bill);
    expect(billSchema.parse(once)).toEqual(once);
    expect(claimSchema.safeParse({ purpose: 'Visit', bills: [once] }).success).toBe(true);
    expect(errors(claimSchema.safeParse({ purpose: 'Visit', bills: [] }))).toEqual({ bills: 'claimBills' });
  });
  it('asks for the journey and for a bill above the limit', () => {
    const b = billSchema.parse(bill);
    expect(billProblem(b, { travel: true, billAbove: 500 })).toEqual({ travel_from: 'claimTravel' });
    expect(billProblem({ ...b, amount: 500 }, { travel: false, billAbove: 500 })).toBeNull();
    expect(billProblem({ ...b, amount: 500.01 }, { travel: false, billAbove: 500 })).toEqual({ file_id: 'claimBillFile' });
  });
  it('needs a bill, an account and a reference to record a payment', () => {
    expect(errors(paySchema.safeParse({ bills: [], total: 0, source_id: '', paid_on: todayInIndia(), reference: ' ' }))).toEqual({ bills: 'payNothing', source_id: 'required', reference: 'required' });
  });
  it('gives the right buttons to each person', () => {
    const base = { status: 'supervisor', mine: false, partPaid: false, fullAccess: false, supervisor: false, permissions: [] as string[] };
    expect(claimRights(base)).toMatchObject({ approve: false, sendBack: false, pay: false });
    expect(claimRights({ ...base, supervisor: true })).toMatchObject({ approve: true, sendBack: true });
    expect(claimRights({ ...base, supervisor: true, status: 'approval' }).approve).toBe(false);
    expect(claimRights({ ...base, supervisor: true, mine: true }).approve).toBe(false);
    const admin = { ...base, permissions: ['finance.claim.approve'] };
    expect(claimRights({ ...admin, status: 'approval' }).approve).toBe(true);
    expect(claimRights({ ...admin, mine: true }).approve).toBe(false);
    expect(claimRights({ ...admin, mine: true, fullAccess: true }).approve).toBe(true);
    const payer = { ...base, status: 'payment', permissions: ['finance.claim.pay'] };
    expect(claimRights(payer)).toMatchObject({ pay: true, sendBack: true, approve: false });
    expect(claimRights({ ...payer, partPaid: true }).sendBack).toBe(false);
    expect(claimRights({ ...base, mine: true, status: 'returned' }).fix).toBe(true);
  });
  it('turns the rules of the database into messages', () => {
    expect(fromPgError({ code: 'P0001', hint: 'claimChanged' })).toBe('claimChanged');
    expect(fromPgError({ code: 'P0001', hint: 'Perhaps you meant "x".' })).toBe('generic');
    expect(fromPgError({ code: 'P0001', hint: null })).toBe('generic');
  });
});

describe('Tally files', () => {
  const ledgers = { ledger: 'Office Rent', group: 'Indirect Expenses', source_ledger: 'SBI Bank', source_group: 'Bank Accounts' };
  const make = (o: Partial<TallyEntry>, type: TallyEntry['voucher']['type'] = 'Payment'): TallyEntry =>
    ({ id, kind: 'expense', entry_date: '2026-04-05', amount: 6000, narration: 'Rent', voucher_no: 'AF/26-27/0001', voucher: { type, ...ledgers }, ...o });
  it('puts spending and income on the right sides', () => {
    expect(toVoucher(make({})).lines).toEqual([{ ledger: 'Office Rent', debit: true, paise: 600000 }, { ledger: 'SBI Bank', debit: false, paise: 600000 }]);
    expect(toVoucher(make({ kind: 'income' }, 'Receipt')).lines[0]).toMatchObject({ ledger: 'SBI Bank', debit: true });
  });
  it('writes debits as negative amounts and dates without dashes', () => {
    const xml = vouchersXml([toVoucher(make({ amount: 120.5, narration: 'Tea & <snacks>\nfor "all"' }))], 'A & B');
    expect(xml).toContain('<AMOUNT>-120.50</AMOUNT>');
    expect(xml).toContain('<AMOUNT>120.50</AMOUNT>');
    expect(xml).toContain('<DATE>20260405</DATE>');
    expect(xml).toContain('Tea &amp; &lt;snacks&gt; for &quot;all&quot;');
    expect(xml).toContain('<SVCURRENTCOMPANY>A &amp; B</SVCURRENTCOMPANY>');
  });
  it('lists every ledger once and finds one that is under two groups', () => {
    const other = make({ voucher: { type: 'Payment', ...ledgers, ledger: 'office rent' } });
    expect(ledgersOf([make({}), other])).toHaveLength(2);
    expect(ledgerClashes([make({}), other])).toEqual([]);
    expect(ledgerClashes([make({}), make({ voucher: { type: 'Payment', ...ledgers, group: 'Duties' } })])).toEqual(['Office Rent']);
    expect(ledgersXml(ledgersOf([make({})]), '')).toContain('<PARENT>Bank Accounts</PARENT>');
  });
  it('drops characters that break XML and keeps Hindi and emoji', () => {
    expect(xmlText('a\u0001b\uD800c किराया 😀')).toBe('abc किराया 😀');
    const bytes = xmlBytes('<?xml version="1.0" encoding="UTF-8"?>\nक', true);
    expect([...bytes.slice(0, 4)]).toEqual([0xff, 0xfe, 0x3c, 0]);
    expect(new TextDecoder('utf-16le').decode(bytes)).toContain('encoding="UTF-16"');
  });
});

describe('Excel files', () => {
  it('can hold dates and several sheets', async () => {
    const row = [new Date('2026-04-05'), 'किराया', 6000.5, null];
    const bytes = await toWorkbook([{ name: 'A/B', headers: ['Date', 'What', 'Amount', 'Note'], rows: [row] }, { name: 'Two', headers: ['x'], rows: [] }]);
    expect(String.fromCharCode(...bytes.slice(0, 2))).toBe('PK');
  });
});

describe('uploads', () => {
  it('looks at the bytes, not at the name', () => {
    const pdf = new TextEncoder().encode('%PDF-1.7');
    expect(looksLike('application/pdf', pdf)).toBe(true);
    expect(looksLike('image/jpeg', pdf)).toBe(false);
    expect(looksLike('text/html', new TextEncoder().encode('<html>'))).toBe(false);
    expect(looksLike('image/png', new Uint8Array())).toBe(false);
  });
});
