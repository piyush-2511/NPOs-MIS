import 'server-only';
import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { amountInWords, amountInWordsHindi } from '@/lib/finance/money';
import { formatDateNumeric } from '@/lib/i18n/format';
import { PDF_FONT } from '../fonts';

export type ReceiptFacts = {
  org: { name: string; address: string; contact: string; pan: string | null; reg_80g: string | null; reg_80g_until: string | null; fcra: string | null };
  donor: { file_no: string; name: string; address: string; id_type: string | null; id_last4: string | null; pan_last4: string | null };
  words: { tax: string; tax_hi: string; thanks: string; thanks_hi: string; signatory: string | null; signatory_title: string | null };
  gift: {
    currency?: string; amount?: number; rate?: number; reference?: string | null; instrument_date?: string | null; bank?: string | null;
    method?: string; method_hi?: string | null; category?: string; category_hi?: string | null; purpose?: string; purpose_hi?: string | null;
    quantity?: number; description?: string | null; item?: string; item_hi?: string | null; unit?: string; unit_hi?: string | null;
  };
};
type Props = {
  lang: 'en' | 'hi'; pan: string | null; facts: ReceiptFacts; number: string; series: string; issuedOn: string; giftOn: string; amount: number; taxBenefit: boolean; cancelled: boolean;
};

const COPY = {
  en: {
    title: 'Donation Receipt', goods: 'Receipt for Goods', fcra: 'Donation Receipt (Foreign Contribution)', no: 'Receipt no.', date: 'Date', cancelled: 'CANCELLED', from: 'Received with thanks from', address: 'Address', pan: 'PAN',
    donorNo: 'Donor no.', id: 'ID', ids: { passport: 'Passport', voter_id: 'Voter ID', driving_licence: 'Driving licence', tax_id: 'Tax ID', ration_card: 'Ration card' }, sum: 'The sum of', worth: 'Goods worth', items: 'Goods', on: 'Received on', by: 'Paid by', ref: 'Reference', bank: 'Bank', dated: 'dated',
    as: 'As', purpose: 'For', foreign: 'In the currency given', orgPan: 'PAN', reg: 'Registration for tax-deductible donations', until: 'valid until', fcraNo: 'FCRA', sign: 'Authorised signatory', foot: 'This receipt was made on a computer.',
    valueNote: 'The value is the one told by the donor.',
  },
  hi: {
    title: 'दान रसीद', goods: 'वस्तु दान रसीद', fcra: 'दान रसीद (विदेशी अंशदान)', no: 'रसीद सं.', date: 'तिथि', cancelled: 'रद्द', from: 'धन्यवाद सहित प्राप्त', address: 'पता', pan: 'पैन',
    donorNo: 'दाता सं.', id: 'पहचान पत्र', ids: { passport: 'पासपोर्ट', voter_id: 'मतदाता पहचान पत्र', driving_licence: 'ड्राइविंग लाइसेंस', tax_id: 'कर पहचान संख्या', ration_card: 'राशन कार्ड' }, sum: 'राशि', worth: 'वस्तुओं का मूल्य', items: 'वस्तुएँ', on: 'प्राप्ति तिथि', by: 'भुगतान का तरीका', ref: 'संदर्भ', bank: 'बैंक', dated: 'दिनांक',
    as: 'श्रेणी', purpose: 'उद्देश्य', foreign: 'दी गई मुद्रा में', orgPan: 'पैन', reg: 'कर कटौती योग्य दान का पंजीकरण', until: 'मान्य', fcraNo: 'एफ़सीआरए', sign: 'अधिकृत हस्ताक्षरकर्ता', foot: 'यह रसीद कंप्यूटर से बनाई गई है।',
    valueNote: 'मूल्य दाता द्वारा बताया गया है।',
  },
} as const;

const navy = '#062746', grey = '#44566A', rule = '#CBD5DF';
const s = StyleSheet.create({
  page: { padding: 40, fontSize: 10, color: navy, fontFamily: PDF_FONT },
  org: { fontSize: 17, fontWeight: 600 },
  small: { fontSize: 8.5, color: grey, marginTop: 2 },
  head: { borderBottomWidth: 2, borderBottomColor: navy, paddingBottom: 10, marginBottom: 14 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 12 },
  title: { fontSize: 14, fontWeight: 600 },
  right: { textAlign: 'right' },
  line: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: rule, paddingVertical: 5 },
  term: { width: 150, color: grey },
  value: { flex: 1 },
  strong: { fontWeight: 600 },
  sum: { marginVertical: 14, padding: 12, backgroundColor: '#F1F4F7' },
  big: { fontSize: 20, fontWeight: 600 },
  tax: { marginTop: 14, fontSize: 9, lineHeight: 1.5 },
  sign: { marginTop: 54, alignSelf: 'flex-end', width: 190, borderTopWidth: 0.75, borderTopColor: navy, paddingTop: 5, textAlign: 'center' },
  foot: { position: 'absolute', bottom: 22, left: 40, right: 40, fontSize: 7.5, color: grey },
  stamp: { position: 'absolute', top: 300, left: 90, fontSize: 66, fontWeight: 600, color: '#B3261E', opacity: 0.22, transform: 'rotate(-28deg)' },
});

const rupees = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** One page, in Hindi or English. Everything on it comes from the copy of the facts kept in the receipt. */
export function DonationReceipt({ lang, pan, facts, number, series, issuedOn, giftOn, amount, taxBenefit, cancelled }: Props) {
  const c = COPY[lang];
  const hi = lang === 'hi';
  const { org, donor, words, gift } = facts;
  const goods = series === 'receipt_in_kind';
  const foreign = series === 'receipt_fcra';
  const pick = (en?: string | null, hindi?: string | null) => (hi && hindi ? hindi : (en ?? ''));
  const title = goods ? c.goods : foreign ? c.fcra : c.title;
  const lines: [string, string | null | undefined][] = [
    [c.from, donor.name], [c.address, donor.address], [c.pan, pan], [c.id, !pan && donor.id_type ? `${c.ids[donor.id_type as keyof typeof c.ids]} XXXX${donor.id_last4}` : null], [c.donorNo, donor.file_no],
    [c.on, formatDateNumeric(giftOn)],
    ...(goods
      ? [[c.items, [`${pick(gift.item, gift.item_hi)}: ${gift.quantity} ${pick(gift.unit, gift.unit_hi)}`, gift.description].filter(Boolean).join('. ')]] as [string, string][]
      : [
          [c.by, pick(gift.method, gift.method_hi)], [c.ref, [gift.reference, gift.instrument_date && `${c.dated} ${formatDateNumeric(gift.instrument_date)}`].filter(Boolean).join(', ')], [c.bank, gift.bank],
          [c.as, pick(gift.category, gift.category_hi)], [c.purpose, pick(gift.purpose, gift.purpose_hi)],
          [c.foreign, gift.currency && gift.currency !== 'INR' ? `${gift.currency} ${rupees.format(Number(gift.amount))} × ${Number(gift.rate)}` : null],
        ] as [string, string | null | undefined][]),
  ];
  const small = [
    org.address, org.contact, org.pan && `${c.orgPan}: ${org.pan}`,
    taxBenefit && org.reg_80g && `${c.reg}: ${org.reg_80g}${org.reg_80g_until ? `, ${c.until} ${formatDateNumeric(org.reg_80g_until)}` : ''}`,
    foreign && org.fcra && `${c.fcraNo}: ${org.fcra}`,
  ].filter((x): x is string => !!x);
  const numberLine = `${c.no} ${number}`;
  const dateLine = `${c.date}: ${formatDateNumeric(issuedOn)}`;
  const sum = `₹ ${rupees.format(amount)}`;
  const thanks = pick(words.thanks, words.thanks_hi);
  return (
    <Document title={`${title} ${number}`} author={org.name} creator="ImpactOS" language={lang}>
      <Page size="A4" style={s.page}>
        <View style={s.head}>
          <Text style={s.org}>{org.name}</Text>
          {small.map((l) => <Text key={l} style={s.small}>{l}</Text>)}
        </View>
        <View style={s.titleRow}>
          <Text style={s.title}>{title}</Text>
          <View style={s.right}>
            <Text style={s.strong}>{numberLine}</Text>
            <Text style={s.small}>{dateLine}</Text>
          </View>
        </View>
        {lines.filter(([, v]) => v).map(([k, v]) => <View key={k} style={s.line}><Text style={s.term}>{k}</Text><Text style={k === c.from ? [s.value, s.strong] : s.value}>{v}</Text></View>)}
        <View style={s.sum}>
          <Text style={s.small}>{goods ? c.worth : c.sum}</Text>
          <Text style={s.big}>{sum}</Text>
          <Text>{hi ? amountInWordsHindi(amount) : amountInWords(amount)}</Text>
        </View>
        {goods && <Text style={s.small}>{c.valueNote}</Text>}
        {thanks ? <Text>{thanks}</Text> : null}
        {taxBenefit && <Text style={s.tax}>{pick(words.tax, words.tax_hi)}</Text>}
        <View style={s.sign} wrap={false}>
          {words.signatory ? <Text style={s.strong}>{words.signatory}</Text> : null}
          <Text>{words.signatory_title || c.sign}</Text>
        </View>
        {cancelled && <Text style={s.stamp}>{c.cancelled}</Text>}
        <Text style={s.foot}>{c.foot}</Text>
      </Page>
    </Document>
  );
}
