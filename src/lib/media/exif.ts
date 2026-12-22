/**
 * Minimal EXIF reader for JPEGs: the capture time and GPS position (if the camera recorded them) and orientation.
 * Read on the phone before compression strips EXIF, so staff can keep the date and an approximate place.
 */
export type ExifInfo = { takenAt: string | null; latitude: number | null; longitude: number | null; orientation: number | null };

const EMPTY: ExifInfo = { takenAt: null, latitude: null, longitude: null, orientation: null };

export function readExif(buf: ArrayBuffer): ExifInfo {
  const v = new DataView(buf);
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return EMPTY;
  let off = 2;
  while (off + 4 <= v.byteLength) {
    const marker = v.getUint16(off);
    const len = v.getUint16(off + 2);
    if (marker === 0xffe1 && off + 10 <= v.byteLength && v.getUint32(off + 4) === 0x45786966) return parseTiff(v, off + 10);
    if ((marker & 0xff00) !== 0xff00 || len < 2) break;
    off += 2 + len;
  }
  return EMPTY;
}

function parseTiff(v: DataView, start: number): ExifInfo {
  const little = v.getUint16(start) === 0x4949;
  const u16 = (o: number) => v.getUint16(start + o, little);
  const u32 = (o: number) => v.getUint32(start + o, little);
  const out: ExifInfo = { ...EMPTY };
  const readIfd = (ifd: number, cb: (tag: number, type: number, count: number, valOff: number) => void) => {
    if (start + ifd + 2 > v.byteLength) return;
    const n = u16(ifd);
    for (let i = 0; i < n; i++) {
      const e = ifd + 2 + i * 12;
      if (start + e + 12 > v.byteLength) return;
      cb(u16(e), u16(e + 2), u32(e + 4), e + 8);
    }
  };
  const ascii = (o: number, count: number) => {
    let s = '';
    for (let i = 0; i < count - 1 && start + o + i < v.byteLength; i++) s += String.fromCharCode(v.getUint8(start + o + i));
    return s;
  };
  const rational = (o: number) => (u32(o + 4) ? u32(o) / u32(o + 4) : 0);
  const dms = (o: number) => rational(o) + rational(o + 8) / 60 + rational(o + 16) / 3600;
  let exifIfd = 0;
  let gpsIfd = 0;
  readIfd(u32(4), (tag, _type, _count, valOff) => {
    if (tag === 0x0112) out.orientation = u16(valOff);
    if (tag === 0x8769) exifIfd = u32(valOff);
    if (tag === 0x8825) gpsIfd = u32(valOff);
  });
  if (exifIfd)
    readIfd(exifIfd, (tag, _t, count, valOff) => {
      if (tag === 0x9003 && count >= 19) {
        const s = ascii(u32(valOff), count); // "YYYY:MM:DD HH:MM:SS"
        const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(s);
        // Camera time has no zone; Indian phones record IST.
        if (m) out.takenAt = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}+05:30`;
      }
    });
  if (gpsIfd) {
    let latRef = 'N';
    let lngRef = 'E';
    let lat: number | null = null;
    let lng: number | null = null;
    readIfd(gpsIfd, (tag, _t, count, valOff) => {
      if (tag === 1) latRef = ascii(valOff, Math.max(count, 2));
      if (tag === 2) lat = dms(u32(valOff));
      if (tag === 3) lngRef = ascii(valOff, Math.max(count, 2));
      if (tag === 4) lng = dms(u32(valOff));
    });
    if (lat !== null && lng !== null) {
      out.latitude = Math.round((latRef === 'S' ? -lat : lat) * 1e6) / 1e6;
      out.longitude = Math.round((lngRef === 'W' ? -lng : lng) * 1e6) / 1e6;
    }
  }
  return out;
}
