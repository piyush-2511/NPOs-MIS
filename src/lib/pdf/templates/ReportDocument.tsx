import 'server-only';
import { Document, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { PDF_FONT } from '../fonts';
import { Letterhead } from '../components/Letterhead';

export type PdfTable = {
  title?: string;
  headers: string[];
  rows: string[][];
  /** Columns on the right, such as amounts. */
  numbers?: number[];
  /** Width of each column compared with the others. All the same when left out. */
  widths?: number[];
  total?: string[];
};
export type ReportProps = {
  title: string;
  orgName: string;
  lines?: string[];
  locale: 'en' | 'hi';
  generatedAt: string;
  details?: [string, string | null | undefined][];
  tables: PdfTable[];
  notes?: string[];
  signatures?: string[];
  /** One picture on each following page, such as the photo of a bill. */
  pictures?: { title: string; data: Uint8Array; format: 'jpg' | 'png' }[];
  landscape?: boolean;
};

const line = '#CBD5DF';
const s = StyleSheet.create({
  page: { paddingTop: 32, paddingHorizontal: 32, paddingBottom: 40, fontSize: 9, color: '#062746' },
  title: { fontSize: 13, fontWeight: 600, marginBottom: 8 },
  h2: { fontSize: 10.5, fontWeight: 600, marginTop: 12, marginBottom: 4 },
  detail: { flexDirection: 'row', marginBottom: 2.5 },
  term: { width: 130, color: '#44566A' },
  value: { flex: 1 },
  row: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: line },
  head: { backgroundColor: '#F1F4F7' },
  cell: { paddingVertical: 4, paddingHorizontal: 3 },
  bold: { fontWeight: 600 },
  right: { textAlign: 'right' },
  note: { marginTop: 8 },
  signs: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 48 },
  sign: { borderTopWidth: 0.75, borderTopColor: '#062746', paddingTop: 4, width: 140, textAlign: 'center' },
  picture: { flex: 1, objectFit: 'contain' },
  footer: { position: 'absolute', bottom: 16, left: 32, right: 32, fontSize: 7.5, color: '#44566A', flexDirection: 'row', justifyContent: 'space-between' },
});

function Row({ table, cells, head, bold }: { table: PdfTable; cells: string[]; head?: boolean; bold?: boolean }) {
  return (
    <View style={head ? [s.row, s.head] : s.row} wrap={false} fixed={head}>
      {cells.map((c, i) => (
        <Text key={i} style={[s.cell, { flex: table.widths?.[i] ?? 1 }, ...(head || bold ? [s.bold] : []), ...(table.numbers?.includes(i) ? [s.right] : [])]}>{c}</Text>
      ))}
    </View>
  );
}

/** The one layout of every Finance document: letterhead, facts, tables, notes, places to sign, then the pictures. */
export function ReportDocument({ title, orgName, lines, locale, generatedAt, details = [], tables, notes = [], signatures = [], pictures = [], landscape }: ReportProps) {
  const footer = (
    <View style={s.footer} fixed>
      <Text>{generatedAt}</Text>
      <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
    </View>
  );
  const page = [s.page, { fontFamily: PDF_FONT }];
  return (
    <Document title={title} author={orgName} creator="ImpactOS" language={locale}>
      <Page size="A4" orientation={landscape ? 'landscape' : 'portrait'} style={page}>
        <Letterhead orgName={orgName} lines={lines} />
        <Text style={s.title}>{title}</Text>
        {details.filter(([, v]) => v).map(([k, v]) => (
          <View key={k} style={s.detail}><Text style={s.term}>{k}</Text><Text style={s.value}>{v}</Text></View>
        ))}
        {tables.map((t, i) => (
          <View key={i} style={{ marginTop: 6 }}>
            {t.title && <Text style={s.h2}>{t.title}</Text>}
            <Row table={t} cells={t.headers} head />
            {t.rows.map((r, j) => <Row key={j} table={t} cells={r} />)}
            {t.total && <Row table={t} cells={t.total} bold />}
          </View>
        ))}
        {notes.map((n) => <Text key={n} style={s.note}>{n}</Text>)}
        {signatures.length > 0 && <View style={s.signs} wrap={false}>{signatures.map((x) => <Text key={x} style={s.sign}>{x}</Text>)}</View>}
        {footer}
      </Page>
      {pictures.map((p) => (
        <Page key={p.title} size="A4" style={page}>
          <Text style={s.h2}>{p.title}</Text>
          {/* react-pdf <Image> renders into a PDF and has no alt attribute. */}
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          <Image style={s.picture} src={{ data: Buffer.from(p.data), format: p.format }} />
          {footer}
        </Page>
      ))}
    </Document>
  );
}
