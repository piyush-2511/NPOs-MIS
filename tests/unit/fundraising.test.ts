import { createElement } from 'react';
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isClosedPage, menuFor } from '@/config/modules';
import { cancelReceiptSchema, donationSchema } from '@/features/donations/schema';
import { donorReportSchema } from '@/features/donor-reports/schema';
import { donorIdSchema } from '@/features/donors/schema';
import { engagementSchema } from '@/features/engagements/schema';
import { decryptSecret, encryptSecret } from '@/lib/crypto/encrypt';
import { keyedHash } from '@/lib/crypto/keyed-hash';
import { amountInWordsHindi } from '@/lib/finance/money';
import { renderPdf } from '@/lib/pdf/render';
import { DonationReceipt, type ReceiptFacts } from '@/lib/pdf/templates/DonationReceipt';
import { allRows } from '@/lib/supabase/all-rows';

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

describe('donation form', () => {
  const base = { donor_id: id(1), donated_on: '2026-12-01', currency: 'INR', amount: '1,25,000.50', exchange_rate: '1', method_id: id(2), instrument_date: '', reference: '', bank_details: '', plan_id: id(3), purpose_id: '', category_id: id(4),
    source_id: '', program_id: '', account_id: '', status_id: id(5), remarks: '' };
  it('reads Indian amounts and leaves empty choices empty', () => {
    expect(donationSchema.parse(base)).toMatchObject({ amount: 125000.5, exchange_rate: 1, purpose_id: null, tax_benefit: false });
  });
  it('refuses unknown currencies, bad rates and a missing donor', () => {
    expect(donationSchema.safeParse({ ...base, currency: 'XXX' }).success).toBe(false);
    for (const exchange_rate of ['0', '-1', 'abc', '']) expect(donationSchema.safeParse({ ...base, currency: 'USD', exchange_rate }).success).toBe(false);
    expect(donationSchema.safeParse({ ...base, donor_id: '' }).error?.issues[0]?.message).toBe('required');
    expect(donationSchema.parse({ ...base, currency: 'USD', exchange_rate: '83.125' }).exchange_rate).toBe(83.125);
  });
  it('asks why a receipt is cancelled', () => {
    expect(cancelReceiptSchema.safeParse({ id: id(1), reason: ' a ' }).success).toBe(false);
  });
});

describe('donor ID, engagement and reports', () => {
  it('checks and tidies the PAN', () => {
    const v = { donor_id: id(1), other_id_type: '', other_id: '' };
    expect(donorIdSchema.parse({ ...v, pan: ' abcde 1234f ' }).pan).toBe('ABCDE1234F');
    expect(donorIdSchema.parse({ ...v, pan: '' }).pan).toBe('');
    expect(donorIdSchema.safeParse({ ...v, pan: 'ABCDE12345' }).success).toBe(false);
  });
  it('needs at least one donor for an engagement', () => {
    const v = { member_id: id(1), engaged_on: '2026-12-01', type_id: id(2), medium_id: id(3), subject: 'Thanks', direction: 'to_donor' };
    expect(engagementSchema.safeParse({ ...v, donor_id: [] }).success).toBe(false);
    expect(engagementSchema.parse({ ...v, donor_id: [id(1), id(2)] }).donor_id).toHaveLength(2);
  });
  it('refuses a report that ends before it starts', () => {
    expect(donorReportSchema.safeParse({ report: 'donations', from: '2026-12-01', to: '2026-11-01', type_id: '', above: '0', format: 'pdf' }).success).toBe(false);
  });
});

describe('amounts in Hindi words', () => {
  it('uses the Indian groups', () => {
    expect(amountInWordsHindi(125050.5)).toBe('एक लाख पच्चीस हज़ार पचास रुपये और पचास पैसे मात्र');
    expect(amountInWordsHindi(919)).toBe('नौ सौ उन्नीस रुपये मात्र');
    expect(amountInWordsHindi(99_99_999)).toBe('निन्यानवे लाख निन्यानवे हज़ार नौ सौ निन्यानवे रुपये मात्र');
    expect(amountInWordsHindi(120000000)).toBe('बारह करोड़ रुपये मात्र');
    expect(amountInWordsHindi(0)).toBe('शून्य रुपये मात्र');
  });
});

describe('fundraising menu', () => {
  it('shows each person only their pages', () => {
    expect(menuFor(['fundraising.donor.view']).find((m) => m.id === 'fundraising')?.pages?.map((p) => p.id)).toEqual(['fundraising.donors', 'fundraising.links', 'fundraising.engagements']);
    expect(menuFor(['program.beneficiary.view']).some((m) => m.id === 'fundraising')).toBe(false);
    expect(isClosedPage('/fundraising/donations/1/edit')).toBe(false);
  });
});

describe('long reports', () => {
  it('reads past the 1,000 rows of one answer', async () => {
    const all = Array.from({ length: 2500 }, (_, i) => i);
    expect(await allRows({ range: async (a, b) => ({ data: all.slice(a, b + 1), error: null }) })).toHaveLength(2500);
    await expect(allRows({ range: async () => ({ data: null, error: new Error('no') }) })).rejects.toThrow('no');
  });
});

describe('receipt PDF', () => {
  const facts: ReceiptFacts = {
    org: { name: 'Asha Vikas Samiti', address: 'Main Road, Korrah, Hazaribagh, Jharkhand, 825301', contact: 'office@example.org', pan: 'AAATA0000A', reg_80g: 'SAMPLE-80G-01', reg_80g_until: '2028-03-31', fcra: 'SAMPLE-FCRA' },
    donor: { file_no: 'D26270001', name: 'Ms Meera Kulkarni', address: 'Main Road, Ranchi, Jharkhand, India', id_type: null, id_last4: null, pan_last4: '234F' },
    words: { tax: 'This donation may be claimed as a deduction under section 133 of the Income-tax Act, 2025, within the limits of the Act.', tax_hi: 'इस दान पर आयकर अधिनियम, 2025 की धारा 133 के अंतर्गत, अधिनियम की सीमाओं में, कटौती का दावा किया जा सकता है।', thanks: 'Thank you for your support.', thanks_hi: 'आपके सहयोग के लिए धन्यवाद।', signatory: 'Kavita Prasad', signatory_title: 'Secretary' },
    gift: { currency: 'INR', amount: 125050.5, rate: 1, reference: 'UTR1182', instrument_date: '2026-12-01', method: 'NEFT', category: 'Donation', category_hi: 'दान', purpose: 'Education', purpose_hi: 'शिक्षा' },
  };
  const base = { pan: 'ABCDE1234F', facts, number: 'R/2627/0001', issuedOn: '2026-12-02', giftOn: '2026-12-01', amount: 125050.5 };
  it.each([
    ['en', { ...base, lang: 'en' as const, series: 'receipt', taxBenefit: true, cancelled: false }],
    ['hi', { ...base, lang: 'hi' as const, series: 'receipt', taxBenefit: true, cancelled: false }],
    ['goods', { ...base, lang: 'en' as const, series: 'receipt_in_kind', taxBenefit: false, cancelled: true, facts: { ...facts, gift: { quantity: 60, item: 'Blankets', unit: 'Numbers', description: 'For the winter' } } }],
    ['fcra', { ...base, lang: 'en' as const, series: 'receipt_fcra', taxBenefit: false, cancelled: false, facts: { ...facts, gift: { ...facts.gift, currency: 'GBP', amount: 1000, rate: 110.255 } } }],
  ])('makes the %s receipt on one page', async (name, props) => {
    const pdf = await renderPdf(createElement(DonationReceipt, props));
    const text = Buffer.from(pdf).toString('latin1');
    expect(text.startsWith('%PDF')).toBe(true);
    expect(text.match(/\/Type \/Page\b(?!s)/g)).toHaveLength(1);
    // For looking at them: RECEIPT_OUT=<folder> npx vitest run tests/unit/fundraising.test.ts
    if (process.env.RECEIPT_OUT) writeFileSync(`${process.env.RECEIPT_OUT}/receipt-${name}.pdf`, pdf);
  });
});

describe('PAN storage', () => {
  it('encrypts the number, and finds the same one again by its hash', async () => {
    const before = process.env.TOKEN_ENCRYPTION_KEY;
    process.env.TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');
    try {
      const [a, b] = await Promise.all([encryptSecret('ABCDE1234F'), encryptSecret('ABCDE1234F')]);
      expect(a).not.toBe(b);
      expect(a).not.toContain('ABCDE1234F');
      expect(await decryptSecret(a)).toBe('ABCDE1234F');
      expect(keyedHash('pan', 'ABCDE1234F')).toBe(keyedHash('pan', 'ABCDE1234F'));
      expect(keyedHash('pan', 'ABCDE1234F')).not.toBe(keyedHash('pan', 'ABCDE1234G'));
      expect(keyedHash('other', 'ABCDE1234F')).not.toBe(keyedHash('pan', 'ABCDE1234F'));
    } finally {
      process.env.TOKEN_ENCRYPTION_KEY = before;
    }
  });
});
