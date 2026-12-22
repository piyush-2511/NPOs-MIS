import { Document, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { PDF_FONT } from '../fonts';

export type StaffCardProps = {
  locale: 'en' | 'hi'; org: string; address: string; photo: { data: Uint8Array; format: 'jpg' | 'png' } | null;
  name: string; code: string; designation: string; branch: string; phone: string | null; bloodGroup: string | null;
  labels: { title: string; code: string; branch: string; phone: string; blood: string; found: string };
};

const s = StyleSheet.create({
  page: { padding: 0, color: '#062746', fontSize: 7 },
  band: { backgroundColor: '#062746', color: '#FFFFFF', paddingVertical: 5, paddingHorizontal: 9, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  org: { fontSize: 8.5, fontWeight: 600, maxWidth: 165 },
  title: { fontSize: 6.5 },
  body: { flexDirection: 'row', padding: 9, gap: 9 },
  photo: { width: 56, height: 70, objectFit: 'cover', borderWidth: 0.5, borderColor: '#CBD5DF' },
  blank: { width: 56, height: 70, backgroundColor: '#F1F4F7' },
  name: { fontSize: 10.5, fontWeight: 600 },
  job: { fontSize: 8, marginBottom: 5 },
  line: { marginBottom: 2 },
  foot: { position: 'absolute', bottom: 6, left: 9, right: 9, fontSize: 5.8, color: '#44566A' },
});

/** Staff ID card in credit-card size (85.6 × 54 mm). */
export function StaffCard({ locale, org, address, photo, name, code, designation, branch, phone, bloodGroup, labels: l }: StaffCardProps) {
  const line = (label: string, value: string | null) => value && <Text style={s.line}>{label}: {value}</Text>;
  return (
    <Document title={`${name} ${code}`} author={org} creator="ImpactOS" language={locale}>
      <Page size={[242.6, 153]} style={[s.page, { fontFamily: PDF_FONT }]}>
        <View style={s.band}><Text style={s.org}>{org}</Text><Text style={s.title}>{l.title}</Text></View>
        <View style={s.body}>
          {/* react-pdf <Image> has no alt attribute; the card is printed, not read on screen. */}
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          {photo ? <Image style={s.photo} src={{ data: Buffer.from(photo.data), format: photo.format }} /> : <View style={s.blank} />}
          <View style={{ flex: 1 }}>
            <Text style={s.name}>{name}</Text>
            <Text style={s.job}>{designation}</Text>
            {line(l.code, code)}{line(l.branch, branch)}{line(l.phone, phone)}{line(l.blood, bloodGroup)}
          </View>
        </View>
        <Text style={s.foot}>{l.found} {address}</Text>
      </Page>
    </Document>
  );
}
