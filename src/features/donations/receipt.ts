import 'server-only';
import { createElement } from 'react';
import { decryptSecret } from '@/lib/crypto/encrypt';
import { renderPdf } from '@/lib/pdf/render';
import { DonationReceipt, type ReceiptFacts } from '@/lib/pdf/templates/DonationReceipt';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { supabaseServer } from '@/lib/supabase/server';

/** A receipt the signed-in person may see, or null. */
export async function readReceipt(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('donation_receipts').select('id, organization_id, number, series, issued_on, gift_on, amount, tax_benefit, details, cancelled_at, cancel_reason').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}
export type ReceiptRecord = NonNullable<Awaited<ReturnType<typeof readReceipt>>>;

/**
 * The PDF is made from the facts copied into the receipt, so it is the same every time. The full PAN is printed only
 * for people who may see it, and on the copy that goes to the donor. Call this only after readReceipt() allowed it.
 */
export async function receiptPdf(r: ReceiptRecord, lang: 'en' | 'hi', fullPan: boolean): Promise<Uint8Array> {
  const facts = r.details as unknown as ReceiptFacts;
  let pan = facts.donor.pan_last4 ? `XXXXXX${facts.donor.pan_last4}` : null;
  if (pan && fullPan) {
    const { data, error } = await supabaseAdmin().from('donation_receipts').select('donor_pan_encrypted').eq('id', r.id).single();
    if (error) throw error;
    if (data.donor_pan_encrypted) pan = await decryptSecret(data.donor_pan_encrypted);
  }
  return renderPdf(createElement(DonationReceipt, {
    lang, pan, facts, number: r.number, series: r.series, issuedOn: r.issued_on, giftOn: r.gift_on, amount: Number(r.amount), taxBenefit: r.tax_benefit, cancelled: !!r.cancelled_at,
  }));
}
export const receiptFileName = (number: string) => `receipt-${number.replace(/[^A-Za-z0-9-]+/g, '-')}.pdf`;
