import { Document, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { PDF_FONT } from '../fonts';
import { Letterhead, type LetterheadProps } from '../components/Letterhead';

/** Program report for donors and the board: people reached with breakdowns, services, activities and photos. */
export type ProgramReportProps = {
  locale: 'en' | 'hi';
  letterhead: LetterheadProps;
  title: string;
  period: string;
  programLine: string;
  summary: { label: string; value: string }[];
  breakdowns: { title: string; rows: { label: string; value: string; share: number }[] }[];
  services: { name: string; people: string; times: string }[];
  activities: { date: string; name: string; place: string; participants: string }[];
  photos: { data: Uint8Array; caption: string }[];
  narrative?: string;
  generatedAt: string;
  labels: Record<
    'summary' | 'breakdowns' | 'services' | 'service' | 'people' | 'times' | 'activities' | 'date' | 'activity' | 'place' | 'participants' | 'photos' | 'notes' | 'page',
    string
  >;
};

const s = StyleSheet.create({
  page: { padding: 34, fontSize: 9.5, color: '#062746', lineHeight: 1.4 },
  h1: { fontSize: 16, fontWeight: 600 },
  meta: { color: '#44566A', marginBottom: 12 },
  h2: { fontSize: 12, fontWeight: 600, marginTop: 14, marginBottom: 6, paddingBottom: 3, borderBottomWidth: 1, borderBottomColor: '#CBD5DF' },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kpi: { width: '23%', backgroundColor: '#F1F4F7', padding: 8, borderRadius: 4 },
  kpiValue: { fontSize: 15, fontWeight: 600 },
  kpiLabel: { fontSize: 8, color: '#44566A' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  block: { width: '47%' },
  barRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 3 },
  barLabel: { width: 80, fontSize: 8.5 },
  barTrack: { flex: 1, height: 7, backgroundColor: '#E1E7ED', marginHorizontal: 4 },
  bar: { height: 7, backgroundColor: '#062746' },
  barValue: { width: 34, fontSize: 8.5, textAlign: 'right' },
  row: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: '#CBD5DF' },
  head: { backgroundColor: '#F1F4F7', fontWeight: 600 },
  cell: { flex: 1, paddingVertical: 3, paddingHorizontal: 3 },
  wide: { flex: 2.4, paddingVertical: 3, paddingHorizontal: 3 },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photo: { width: 160, height: 110, objectFit: 'cover' },
  caption: { fontSize: 7.5, color: '#44566A', width: 160 },
  footer: { position: 'absolute', bottom: 16, left: 34, right: 34, fontSize: 7.5, color: '#44566A', flexDirection: 'row', justifyContent: 'space-between' },
});

export function ProgramReport(p: ProgramReportProps) {
  const L = p.labels;
  return (
    <Document title={p.title} author={p.letterhead.orgName} creator="ImpactOS" language={p.locale}>
      <Page size="A4" style={[s.page, { fontFamily: PDF_FONT }]}>
        <Letterhead {...p.letterhead} />
        <Text style={s.h1}>{p.title}</Text>
        <Text style={s.meta}>
          {p.programLine} · {p.period}
        </Text>

        <Text style={s.h2}>{L.summary}</Text>
        <View style={s.kpis}>
          {p.summary.map((k) => (
            <View key={k.label} style={s.kpi}>
              <Text style={s.kpiValue}>{k.value}</Text>
              <Text style={s.kpiLabel}>{k.label}</Text>
            </View>
          ))}
        </View>
        {p.narrative ? (
          <>
            <Text style={s.h2}>{L.notes}</Text>
            <Text>{p.narrative}</Text>
          </>
        ) : null}

        <Text style={s.h2}>{L.breakdowns}</Text>
        <View style={s.grid}>
          {p.breakdowns.map((b) => (
            <View key={b.title} style={s.block} wrap={false}>
              <Text style={{ fontWeight: 600, marginBottom: 4 }}>{b.title}</Text>
              {b.rows.map((r) => (
                <View key={r.label} style={s.barRow}>
                  <Text style={s.barLabel}>{r.label}</Text>
                  <View style={s.barTrack}>
                    <View style={[s.bar, { width: `${Math.max(0, Math.min(100, r.share))}%` }]} />
                  </View>
                  <Text style={s.barValue}>{r.value}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>

        <Text style={s.h2}>{L.services}</Text>
        <View style={[s.row, s.head]}>
          <Text style={s.wide}>{L.service}</Text>
          <Text style={s.cell}>{L.people}</Text>
          <Text style={s.cell}>{L.times}</Text>
        </View>
        {p.services.map((r) => (
          <View key={r.name} style={s.row} wrap={false}>
            <Text style={s.wide}>{r.name}</Text>
            <Text style={s.cell}>{r.people}</Text>
            <Text style={s.cell}>{r.times}</Text>
          </View>
        ))}

        <Text style={s.h2}>{L.activities}</Text>
        <View style={[s.row, s.head]} fixed>
          <Text style={s.cell}>{L.date}</Text>
          <Text style={s.wide}>{L.activity}</Text>
          <Text style={s.cell}>{L.place}</Text>
          <Text style={s.cell}>{L.participants}</Text>
        </View>
        {p.activities.map((a, i) => (
          <View key={i} style={s.row} wrap={false}>
            <Text style={s.cell}>{a.date}</Text>
            <Text style={s.wide}>{a.name}</Text>
            <Text style={s.cell}>{a.place}</Text>
            <Text style={s.cell}>{a.participants}</Text>
          </View>
        ))}

        {p.photos.length > 0 && (
          <>
            <Text style={s.h2} break>
              {L.photos}
            </Text>
            <View style={s.photos}>
              {p.photos.map((ph, i) => (
                <View key={i} wrap={false}>
                  {/* eslint-disable-next-line jsx-a11y/alt-text */}
                  <Image style={s.photo} src={{ data: Buffer.from(ph.data), format: 'jpg' }} />
                  <Text style={s.caption}>{ph.caption}</Text>
                </View>
              ))}
            </View>
          </>
        )}
        <View style={s.footer} fixed>
          <Text>{p.generatedAt}</Text>
          <Text render={({ pageNumber, totalPages }) => `${L.page} ${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
