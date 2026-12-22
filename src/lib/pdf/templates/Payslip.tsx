import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { amountInWords, amountInWordsHindi } from '@/lib/finance/money';
import { formatDateNumeric, formatMonth } from '@/lib/i18n/format';
import { PDF_FONT } from '../fonts';

type Props = {
  lang: 'en' | 'hi'; address: string; month: string; days: number; unpaidDays: number; paidOn: string | null; draft: boolean; note: string | null;
  facts: { name: string; code: string; designation: string | null; department: string | null; branch: string | null; joined_on: string; bank: string | null; account_last4: string | null; pan_last4: string | null; uan: string | null; esi_number: string | null; org: string };
  basic: number; hra: number; other: number; gross: number; addition: number; deduction: number; pf: number; esi: number; professionalTax: number; tds: number; net: number; pfEmployer: number; esiEmployer: number;
};

const COPY = {
  en: { title: 'Payslip', name: 'Name', code: 'Employee code', job: 'Designation', dept: 'Department', branch: 'Branch', joined: 'Joined on', bank: 'Bank account', pan: 'PAN', uan: 'UAN (PF)', esiNo: 'ESI number', days: 'Days in the month', unpaid: 'Days without pay', paidOn: 'Paid on',
    earnings: 'Earnings', deductions: 'Deductions', basic: 'Basic pay', hra: 'House rent allowance', other: 'Other allowance', cut: 'Less days without pay', extra: 'Addition', gross: 'Total earned', pf: 'Provident fund (PF)', esi: 'ESI', pt: 'Professional tax', tds: 'Income tax (TDS)', less: 'Other deduction', totalLess: 'Total deducted',
    net: 'Net pay', employer: 'Paid by the organisation as well', note: 'Note', draft: 'DRAFT', foot: 'Made by computer. No signature is needed.' },
  hi: { title: 'वेतन पर्ची', name: 'नाम', code: 'कर्मचारी कोड', job: 'पदनाम', dept: 'विभाग', branch: 'शाखा', joined: 'कार्यभार तिथि', bank: 'बैंक खाता', pan: 'पैन', uan: 'यूएएन (पीएफ)', esiNo: 'ईएसआई नंबर', days: 'महीने के दिन', unpaid: 'बिना वेतन के दिन', paidOn: 'भुगतान तिथि',
    earnings: 'आय', deductions: 'कटौती', basic: 'मूल वेतन', hra: 'मकान किराया भत्ता', other: 'अन्य भत्ता', cut: 'बिना वेतन के दिनों की कटौती', extra: 'अतिरिक्त', gross: 'कुल आय', pf: 'भविष्य निधि (पीएफ)', esi: 'ईएसआई', pt: 'व्यवसाय कर', tds: 'आयकर (टीडीएस)', less: 'अन्य कटौती', totalLess: 'कुल कटौती',
    net: 'शुद्ध वेतन', employer: 'संस्था द्वारा अलग से जमा', note: 'टिप्पणी', draft: 'मसौदा', foot: 'कंप्यूटर से बनी पर्ची। हस्ताक्षर की आवश्यकता नहीं।' },
} as const;

const s = StyleSheet.create({
  page: { padding: 42, fontFamily: PDF_FONT, fontSize: 9.5, color: '#062746' },
  head: { borderBottomWidth: 1.5, borderBottomColor: '#062746', paddingBottom: 9, marginBottom: 12 },
  org: { fontSize: 15, fontWeight: 600 },
  small: { fontSize: 8, color: '#44566A' },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  title: { fontSize: 13, fontWeight: 600 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12 },
  pair: { width: '50%', flexDirection: 'row', marginBottom: 4 },
  term: { width: 105, color: '#44566A' },
  value: { flex: 1 },
  cols: { flexDirection: 'row', gap: 14 },
  col: { flex: 1, borderWidth: 0.75, borderColor: '#CBD5DF' },
  colHead: { backgroundColor: '#F1F4F7', padding: 5, fontWeight: 600 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, paddingHorizontal: 6 },
  total: { borderTopWidth: 0.75, borderTopColor: '#CBD5DF', fontWeight: 600 },
  net: { marginTop: 14, padding: 10, backgroundColor: '#F1F4F7' },
  big: { fontSize: 15, fontWeight: 600 },
  stamp: { position: 'absolute', top: 330, left: 170, fontSize: 48, color: '#CBD5DF', fontWeight: 600 },
  foot: { position: 'absolute', bottom: 28, left: 42, right: 42, fontSize: 7.5, color: '#44566A', textAlign: 'center' },
});
const two = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** One A4 page. All of it comes from the copy kept in the payroll line, so an old payslip never changes. */
export function Payslip(p: Props) {
  const c = COPY[p.lang];
  const f = p.facts;
  const full = p.basic + p.hra + p.other;
  const lost = Math.round((full - p.gross) * 100) / 100;
  const facts: [string, string | null][] = [
    [c.name, f.name], [c.code, f.code], [c.job, f.designation], [c.dept, f.department], [c.branch, f.branch], [c.joined, formatDateNumeric(f.joined_on)], [c.days, String(p.days)], [c.unpaid, String(p.unpaidDays)],
    [c.bank, f.account_last4 && [f.bank, `XXXX${f.account_last4}`].filter(Boolean).join(', ')], [c.pan, f.pan_last4 && `XXXXXX${f.pan_last4}`], [c.uan, f.uan], [c.esiNo, f.esi_number], [c.paidOn, p.paidOn && formatDateNumeric(p.paidOn)],
  ];
  const earned: [string, number][] = [[c.basic, p.basic], [c.hra, p.hra], [c.other, p.other], [c.cut, -lost], [c.extra, p.addition]];
  const less: [string, number][] = [[c.pf, p.pf], [c.esi, p.esi], [c.pt, p.professionalTax], [c.tds, p.tds], [c.less, p.deduction]];
  const row = ([k, v]: [string, number]) => v !== 0 && <View key={k} style={s.row}><Text>{k}</Text><Text>{two.format(v)}</Text></View>;
  const month = formatMonth(p.month, p.lang);
  const net = `₹ ${two.format(p.net)}`;
  const employer = [p.pfEmployer > 0 && `${c.pf} ₹ ${two.format(p.pfEmployer)}`, p.esiEmployer > 0 && `${c.esi} ₹ ${two.format(p.esiEmployer)}`].filter(Boolean).join(', ');
  return (
    <Document title={`${c.title} ${month} ${f.name}`} author={f.org} creator="ImpactOS" language={p.lang}>
      <Page size="A4" style={s.page}>
        <View style={s.head}><Text style={s.org}>{f.org}</Text><Text style={s.small}>{p.address}</Text></View>
        <View style={s.titleRow}><Text style={s.title}>{c.title}</Text><Text style={s.title}>{month}</Text></View>
        <View style={s.grid}>{facts.filter(([, v]) => v).map(([k, v]) => <View key={k} style={s.pair}><Text style={s.term}>{k}</Text><Text style={s.value}>{v}</Text></View>)}</View>
        <View style={s.cols}>
          <View style={s.col}>
            <Text style={s.colHead}>{c.earnings}</Text>
            {earned.map(row)}
            <View style={[s.row, s.total]}><Text>{c.gross}</Text><Text>{two.format(p.gross + p.addition)}</Text></View>
          </View>
          <View style={s.col}>
            <Text style={s.colHead}>{c.deductions}</Text>
            {less.map(row)}
            <View style={[s.row, s.total]}><Text>{c.totalLess}</Text><Text>{two.format(p.pf + p.esi + p.professionalTax + p.tds + p.deduction)}</Text></View>
          </View>
        </View>
        <View style={s.net}>
          <Text style={s.small}>{c.net}</Text>
          <Text style={s.big}>{net}</Text>
          {p.net >= 0 && <Text>{p.lang === 'hi' ? amountInWordsHindi(p.net) : amountInWords(p.net)}</Text>}
        </View>
        {employer ? <Text style={[s.small, { marginTop: 8 }]}>{c.employer}: {employer}</Text> : null}
        {p.note ? <Text style={[s.small, { marginTop: 4 }]}>{c.note}: {p.note}</Text> : null}
        {p.draft && <Text style={s.stamp}>{c.draft}</Text>}
        <Text style={s.foot}>{c.foot}</Text>
      </Page>
    </Document>
  );
}
