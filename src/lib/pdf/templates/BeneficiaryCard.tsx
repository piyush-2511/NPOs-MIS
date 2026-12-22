import { Document, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { PDF_FONT } from '../fonts';

/**
 * Beneficiary ID card, credit-card size (85.6 × 54 mm), one per page so a print shop can cut them. The QR code holds
 * only a link to the record (staff must be signed in to open it); no personal data is encoded.
 */
export type BeneficiaryCardProps = {
  locale: 'en' | 'hi';
  orgName: string;
  cards: {
    code: string;
    name: string;
    guardian: string | null;
    sexAge: string;
    village: string;
    program: string;
    qrDataUrl: string;
    photo?: Uint8Array | null;
  }[];
  labels: Record<'title' | 'id' | 'guardian' | 'village' | 'program' | 'scan', string>;
};

const CARD: [number, number] = [242.6, 153]; // 85.6 × 54 mm in points
const s = StyleSheet.create({
  page: { padding: 8, color: '#062746', fontSize: 7 },
  band: { backgroundColor: '#062746', color: '#FFFFFF', paddingVertical: 3, paddingHorizontal: 6, flexDirection: 'row', justifyContent: 'space-between' },
  org: { fontSize: 7.5, fontWeight: 600, maxWidth: 160 },
  title: { fontSize: 6.5 },
  body: { flexDirection: 'row', paddingTop: 6, gap: 6 },
  photo: { width: 46, height: 56, objectFit: 'cover', borderWidth: 0.5, borderColor: '#CBD5DF' },
  photoBlank: { width: 46, height: 56, backgroundColor: '#F1F4F7' },
  info: { flex: 1 },
  name: { fontSize: 9.5, fontWeight: 600, marginBottom: 2 },
  label: { color: '#44566A', fontSize: 6 },
  value: { marginBottom: 2 },
  code: { fontFamily: 'Courier', fontSize: 9, fontWeight: 600, marginBottom: 2 },
  qr: { width: 58, height: 58 },
  scan: { fontSize: 5.5, color: '#44566A', textAlign: 'center' },
});

export function BeneficiaryCard({ locale, orgName, cards, labels }: BeneficiaryCardProps) {
  return (
    <Document title={labels.title} author={orgName} creator="ImpactOS" language={locale}>
      {cards.map((c) => (
        <Page key={c.code} size={CARD} style={[s.page, { fontFamily: PDF_FONT }]}>
          <View style={s.band}>
            <Text style={s.org}>{orgName}</Text>
            <Text style={s.title}>{labels.title}</Text>
          </View>
          <View style={s.body}>
            {/* react-pdf <Image> has no alt attribute; the card is printed, not read on screen. */}
            {/* eslint-disable-next-line jsx-a11y/alt-text */}
            {c.photo ? <Image style={s.photo} src={{ data: Buffer.from(c.photo), format: 'jpg' }} /> : <View style={s.photoBlank} />}
            <View style={s.info}>
              <Text style={s.name}>{c.name}</Text>
              <Text style={s.label}>{labels.id}</Text>
              <Text style={s.code}>{c.code}</Text>
              <Text style={s.value}>{c.sexAge}</Text>
              {c.guardian && (
                <Text style={s.value}>
                  {labels.guardian}: {c.guardian}
                </Text>
              )}
              <Text style={s.value}>
                {labels.village}: {c.village}
              </Text>
              <Text style={s.value}>
                {labels.program}: {c.program}
              </Text>
            </View>
            <View>
              {/* eslint-disable-next-line jsx-a11y/alt-text */}
              <Image style={s.qr} src={c.qrDataUrl} />
              <Text style={s.scan}>{labels.scan}</Text>
            </View>
          </View>
        </Page>
      ))}
    </Document>
  );
}
