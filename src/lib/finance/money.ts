import type { Locale } from '@/lib/i18n/config';
import { formatINR } from '@/lib/i18n/format';

/** Sums are done in paise, so 0.10 + 0.20 is exactly 0.30. */
export const toPaise = (rupees: number | string) => Math.round(Number(rupees) * 100);
export const sumMoney = (amounts: readonly (number | string)[]) => amounts.reduce<number>((s, a) => s + toPaise(a), 0) / 100;

/** ₹6,000 or ₹120.50: paise are shown only when there are any. */
export const rupees = (n: number, locale: Locale = 'en') => formatINR(n, locale, { paise: toPaise(n) % 100 !== 0 });

/** Share of a budget that is used, in whole percent. Null when there is no budget. */
export const usedPercent = (spent: number, budget: number) => (budget > 0 ? Math.round((spent / budget) * 100) : null);

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const below100 = (n: number) => (n < 20 ? ONES[n]! : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`);

function words(n: number): string {
  const parts: string[] = [];
  const crore = Math.floor(n / 1e7);
  if (crore) parts.push(`${words(crore)} Crore`);
  const lakh = Math.floor((n % 1e7) / 1e5);
  if (lakh) parts.push(`${below100(lakh)} Lakh`);
  const thousand = Math.floor((n % 1e5) / 1000);
  if (thousand) parts.push(`${below100(thousand)} Thousand`);
  const hundred = Math.floor((n % 1000) / 100);
  if (hundred) parts.push(`${ONES[hundred]} Hundred`);
  if (n % 100) parts.push(below100(n % 100));
  return parts.join(' ');
}

/** "Rupees One Lakh Twenty Five Thousand Fifty and Fifty Paise Only", for printed forms. */
export function amountInWords(amount: number): string {
  const paise = toPaise(amount);
  const whole = Math.floor(paise / 100);
  return `Rupees ${whole ? words(whole) : 'Zero'}${paise % 100 ? ` and ${below100(paise % 100)} Paise` : ''} Only`;
}
