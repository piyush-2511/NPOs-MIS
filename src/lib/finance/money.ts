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

// Hindi has its own word for every number up to 99.
const HINDI = 'शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरेपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरेसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सतासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे'.split(' ');

function hindiWords(n: number): string {
  const parts: string[] = [];
  const crore = Math.floor(n / 1e7);
  if (crore) parts.push(`${hindiWords(crore)} करोड़`);
  const lakh = Math.floor((n % 1e7) / 1e5);
  if (lakh) parts.push(`${HINDI[lakh]} लाख`);
  const thousand = Math.floor((n % 1e5) / 1000);
  if (thousand) parts.push(`${HINDI[thousand]} हज़ार`);
  const hundred = Math.floor((n % 1000) / 100);
  if (hundred) parts.push(`${HINDI[hundred]} सौ`);
  if (n % 100) parts.push(HINDI[n % 100]!);
  return parts.join(' ');
}

/** "एक लाख पच्चीस हज़ार पचास रुपये और पचास पैसे मात्र", for papers in Hindi. */
export function amountInWordsHindi(amount: number): string {
  const paise = toPaise(amount);
  const whole = Math.floor(paise / 100);
  return `${whole ? hindiWords(whole) : HINDI[0]} रुपये${paise % 100 ? ` और ${HINDI[paise % 100]} पैसे` : ''} मात्र`;
}
